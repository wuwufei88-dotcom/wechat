# server/routes/orders.py
import json, uuid
from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import db, Order, OrderItem, Car, User
from sqlalchemy import func

orders_bp = Blueprint('orders', __name__)

def ok(data=None, msg='success'):
    return jsonify({'code': 200, 'message': msg, 'data': data})

def err(msg, code=400):
    return jsonify({'code': code, 'message': msg}), code


PAID_STATUSES = ('paid', 'using', 'done', 'refunded')


def _recalc_car_paid_orders_count(car_id: int):
    """把车辆的“已支付订单次数”从数据库聚合写回 cars.orders_count。"""
    paid_cnt = (
        db.session.query(func.count(OrderItem.id))
        .join(Order, Order.id == OrderItem.order_id)
        .filter(OrderItem.car_id == car_id, Order.status.in_(PAID_STATUSES))
        .scalar()
    ) or 0
    car = Car.query.get(car_id)
    if car:
        car.orders_count = int(paid_cnt)


@orders_bp.route('', methods=['POST'])
@jwt_required()
def create_order():
    user_id = int(get_jwt_identity())
    data = request.get_json()

    items = data.get('items', [])
    if not items:
        return err('订单为空')

    order_id = 'ORD' + uuid.uuid4().hex[:16].upper()
    total_price = sum(i.get('price', 0) * i.get('days', 1) * i.get('quantity', 1) for i in items) + 2000  # 含押金

    car = Car.query.get(items[0].get('id', ''))
    user= User.query.get(user_id)
    merchant_names = ','.join([item.get('merchantName', '') for item in items])
    names = ','.join([item.get('name', '') for item in items])

    order = Order(
        id=order_id,
        user_id=user_id,
        merchant_id=items[0].get('merchantId', 1),
        Merchantname=merchant_names,
        name=names,
        username=user.nickname,
        imagecar=car.images,
        total_price=total_price,
        situation='待支付' if data.get('orderMethod') == 'online' else '待取车',
        status='unpaid' if data.get('orderMethod') == 'online' else 'paid',
        start_date=data.get('startDate', ''),
        end_date=data.get('endDate', ''),
        total_days=data.get('totalDays', 1),
        address=data.get('address', ''),
        remark=data.get('remark', ''),
        order_method=data.get('orderMethod', 'online'),
        items=json.dumps(items, ensure_ascii=False)
    )
    db.session.add(order)

    # 创建订单明细，减库存
    for item in items:
        car = Car.query.get(item['id'])
        if car:
            days = item.get('days', 1)
            oi = OrderItem(
                order_id=order_id,
                car_id=item['id'],
                days=days,
                price=item['price'],
                subtotal=item['price'] * days
            )
            db.session.add(oi)
            car.stock = max(0, car.stock - 1)

    db.session.commit()

    # 若是线下订单：创建即视为已支付，租车次数应同步为“支付次数”
    if order.status in PAID_STATUSES:
        for item in items:
            try:
                _recalc_car_paid_orders_count(int(item['id']))
            except Exception:
                pass
        db.session.commit()

    return ok({'orderId': order_id, 'totalPrice': total_price, 'status': order.status})


@orders_bp.route('', methods=['GET'])
@jwt_required()
def get_orders():
    identity = get_jwt_identity()
    status = request.args.get('status', '')
    page = request.args.get('page', 1, type=int)

    if identity.startswith('merchant_'):
        merchant_id = int(identity.split('_')[1])
        q = Order.query.filter_by(merchant_id=merchant_id)
    else:
        user_id = int(identity)
        q = Order.query.filter_by(user_id=user_id)

    if status:
        q = q.filter_by(status=status)

    orders = q.order_by(Order.created_at.desc())\
        .offset((page-1)*10).limit(10).all()
    total = q.count()
    return ok({'list': [o.to_dict() for o in orders], 'total': total})


@orders_bp.route('/<order_id>', methods=['GET'])
@jwt_required()
def get_order_detail(order_id):
    order = Order.query.get_or_404(order_id)
    return ok(order.to_dict())


@orders_bp.route('/<order_id>/status', methods=['PUT'])
@jwt_required()
def update_status(order_id):
    order = Order.query.get_or_404(order_id)
    data = request.get_json()
    new_status = data.get('status')

    valid = ['unpaid','paid','using','done','refunded','cancelled']
    if new_status not in valid:
        return err('状态无效')

    map = {
        'unpaid': '待支付',
        'paid': '待取车',
        'using': '租赁中',
        'done': '已完成',
        'refunded': '已退款',
        'cancelled': '已取消'
    }
    sit=map.get(new_status, '')
    # 完成订单：只恢复库存（租车次数按“支付次数”统计，不在 done 时+1）
    if new_status == 'done' and order.status == 'using':
        items = json.loads(order.items) if order.items else []
        for item in items:
            car = Car.query.get(item['id'])
            if car:
                car.stock += 1

    # 取消/退款时恢复库存
    if new_status in ('cancelled', 'refunded') and order.status not in ('cancelled', 'refunded'):
        items = json.loads(order.items) if order.items else []
        for item in items:
            car = Car.query.get(item['id'])
            if car:
                car.stock += 1

    order.situation = sit
    order.status = new_status
    db.session.commit()

    # 状态变更可能影响“已支付”口径，统一重算涉及的车辆次数
    if new_status in PAID_STATUSES or order.status in PAID_STATUSES:
        items = json.loads(order.items) if order.items else []
        for item in items:
            try:
                _recalc_car_paid_orders_count(int(item['id']))
            except Exception:
                pass
        db.session.commit()

    return ok({'status': new_status})


@orders_bp.route('/<order_id>/pay', methods=['POST'])
@jwt_required()
def pay_order(order_id):
    """模拟支付（生产环境接微信支付SDK）"""
    order = Order.query.get_or_404(order_id)
    if order.status != 'unpaid':
        return err('订单状态不支持支付')
    order.status = 'paid'
    order.situation = '待取车'
    db.session.commit()

    # 支付成功：把车辆租车次数更新为“真实支付次数”
    items = json.loads(order.items) if order.items else []
    for item in items:
        try:
            _recalc_car_paid_orders_count(int(item['id']))
        except Exception:
            pass
    db.session.commit()

    return ok({'status': 'paid', 'message': '支付成功'})