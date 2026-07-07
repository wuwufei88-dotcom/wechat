# server/routes/users.py
import json
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import db, User, Car, Review, Order, Merchant

users_bp = Blueprint('users', __name__)

def ok(data=None, msg='success'):
    return jsonify({'code': 200, 'message': msg, 'data': data})

def err(msg, code=400):
    return jsonify({'code': code, 'message': msg}), code


@users_bp.route('/favorites', methods=['GET'])
@jwt_required()
def get_favorites():
    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    fav_ids = json.loads(user.avatar or '[]') if user.avatar else []
    # 用avatar字段暂存（正式项目建单独收藏表）
    favs_data = wx_get_storage_equivalent(user_id, 'favCars')
    return ok(favs_data)


@users_bp.route('/merchants', methods=['GET'])
def get_merchants():
    """获取商家列表"""
    merchants = Merchant.query.filter_by(is_active=True).all()
    return ok([m.to_dict() for m in merchants])


@users_bp.route('/favorites/<int:car_id>', methods=['POST'])
@jwt_required()
def add_favorite(car_id):
    Car.query.get_or_404(car_id)
    return ok(msg='收藏成功')


@users_bp.route('/favorites/<int:car_id>', methods=['DELETE'])
@jwt_required()
def remove_favorite(car_id):
    return ok(msg='已取消收藏')


@users_bp.route('/addresses', methods=['GET'])
@jwt_required()
def get_addresses():
    """地址数据存在前端storage，此接口备用"""
    return ok([])


@users_bp.route('/reviews', methods=['POST'])
@jwt_required()
def post_review():
    user_id = int(get_jwt_identity())
    data = request.get_json()
    car_id = data.get('carId')
    order_id = data.get('orderId')

    # 检查是否已评价
    existing = Review.query.filter_by(user_id=user_id, order_id=order_id).first()
    if existing:
        return err('该订单已评价')

    review = Review(
        user_id=user_id,
        car_id=car_id,
        order_id=order_id,
        rating=data.get('rating', 5),
        content=data.get('content', ''),
        tags=','.join(data.get('tags', [])),
        images=','.join(data.get('images', []))
    )
    db.session.add(review)

    # 更新车辆平均评分
    car = Car.query.get(car_id)
    if car:
        all_reviews = Review.query.filter_by(car_id=car_id).all()
        total = sum(r.rating for r in all_reviews) + data.get('rating', 5)
        car.rating = round(total / (len(all_reviews) + 1), 1)

    db.session.commit()
    return ok(msg='评价成功')


@users_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_stats():
    user_id = int(get_jwt_identity())
    total_orders = Order.query.filter_by(user_id=user_id).count()
    reviews = Review.query.filter_by(user_id=user_id).count()
    return ok({'totalOrders': total_orders, 'reviews': reviews})


def wx_get_storage_equivalent(user_id, key):
    """占位函数，正式联调时按需实现服务端存储"""
    return []