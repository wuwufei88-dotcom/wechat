# server/routes/cars.py
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import db, Car, Review, Announcement

cars_bp = Blueprint('cars', __name__)

def ok(data=None, msg='success'):
    return jsonify({'code': 200, 'message': msg, 'data': data})

def err(msg, code=400):
    return jsonify({'code': code, 'message': msg}), code


@cars_bp.route('', methods=['GET'])
def get_cars():
    tag   = request.args.get('tag','')
    category = request.args.get('category', 0, type=int)
    keyword    = request.args.get('keyword', '')
    hot        = request.args.get('hot', 0, type=int)
    merchant_id = request.args.get('merchantId', 0, type=int)
    sort_by    = request.args.get('sortBy', 'default')
    price_min  = request.args.get('priceMin', 0, type=float)
    price_max  = request.args.get('priceMax', 9999, type=float)
    seats      = request.args.get('seats', 0, type=int)
    page       = request.args.get('page', 1, type=int)
    page_size  = request.args.get('pageSize', 10, type=int)

    q = Car.query.filter_by(status=1)

    if tag and tag != '全部':
        q = q.filter(Car.tags.like(f'%{tag}%'))
    if category:
        q = q.filter_by(category=category)
    if merchant_id:
        q = q.filter_by(merchant_id=merchant_id)
    if keyword:
        q = q.filter(Car.name.ilike(f'%{keyword}%'))
    if price_max < 9999:
        q = q.filter(Car.price >= price_min, Car.price <= price_max)
    if seats:
        if seats >= 7:
            q = q.filter(Car.seats >= 7)
        else:
            q = q.filter_by(seats=seats)
    if sort_by == 'price':
        q = q.order_by(Car.price)
    elif sort_by == 'orders':
        q = q.order_by(Car.orders_count.desc())
    elif sort_by == 'rating':
        q = q.order_by(Car.rating.desc())
    elif hot:
        q = q.order_by(Car.orders_count.desc())

    total = q.count()
    cars = q.offset((page-1)*page_size).limit(page_size).all()
    return ok({'list': [c.to_dict() for c in cars], 'total': total, 'page': page})


@cars_bp.route('/<int:car_id>', methods=['GET'])
def get_car_detail(car_id):
    car = Car.query.get_or_404(car_id)
    return ok(car.to_dict(detail=True))


@cars_bp.route('/<int:car_id>/reviews', methods=['GET'])
def get_reviews(car_id):
    page = request.args.get('page', 1, type=int)
    reviews = Review.query.filter_by(car_id=car_id)\
        .order_by(Review.created_at.desc())\
        .offset((page-1)*10).limit(10).all()
    total = Review.query.filter_by(car_id=car_id).count()
    # 评分统计
    rating_dist = {5:0, 4:0, 3:0, 2:0, 1:0}
    all_rv = Review.query.filter_by(car_id=car_id).all()
    for r in all_rv:
        rating_dist[r.rating] = rating_dist.get(r.rating, 0) + 1
    bars = []
    for star in [5, 4, 3, 2, 1]:
        pct = round(rating_dist[star] / total * 100) if total else 0
        bars.append({'star': star, 'pct': f'{pct}%'})
    return ok({
        'list': [r.to_dict() for r in reviews],
        'total': total,
        'ratingBars': bars
    })


@cars_bp.route('', methods=['POST'])
@jwt_required()
def create_car():
    identity = get_jwt_identity()
    if not identity.startswith('merchant_'):
        return err('无权限', 403)
    merchant_id = int(identity.split('_')[1])
    data = request.get_json()
    car = Car(
        name=data['name'],
        category=data.get('category', 1),
        price=data['price'],
        origin_price=data.get('originPrice'),
        discount=data.get('discount'),
        stock=data.get('stock', 1),
        seats=data.get('seats', 5),
        fuel=data.get('fuel', '汽油'),
        year=data.get('year', '2024'),
        displacement=data.get('displacement', ''),
        tags=','.join(data.get('tags', [])),
        images=','.join(data.get('images', [])),
        description=data.get('description', ''),
        merchant_id=merchant_id
    )
    db.session.add(car)
    db.session.commit()
    return ok(car.to_dict(), '上架成功')


@cars_bp.route('/<int:car_id>', methods=['PUT'])
@jwt_required()
def update_car(car_id):
    identity = get_jwt_identity()
    if not identity.startswith('merchant_'):
        return err('无权限', 403)
    car = Car.query.get_or_404(car_id)
    data = request.get_json()
    for field in ['name','category','price','origin_price','discount','stock',
                  'seats','fuel','year','displacement','description']:
        if field in data:
            setattr(car, field, data[field])
    if 'tags' in data:
        car.tags = ','.join(data['tags'])
    if 'images' in data:
        car.images = ','.join(data['images'])
    if 'status' in data:
        car.status = data['status']
    db.session.commit()
    return ok(car.to_dict())


@cars_bp.route('/announcements', methods=['GET'])
def get_announcements():
    items = Announcement.query.filter_by(is_active=True)\
        .order_by(Announcement.created_at.desc()).limit(5).all()
    return ok([{'id': a.id, 'content': a.content, 'type': a.type} for a in items])