# server/models.py
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from sqlalchemy.sql import func
db = SQLAlchemy()

class User(db.Model):
    __tablename__ = 'users'
    id         = db.Column(db.Integer, primary_key=True)
    nickname   = db.Column(db.String(50), nullable=False)
    phone      = db.Column(db.String(11), unique=True, nullable=False)
    password   = db.Column(db.String(256), nullable=False)
    occupation = db.Column(db.String(30), default='')
    avatar     = db.Column(db.String(255), default='')
    balance    = db.Column(db.Float, default=0.0)
    is_active  = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.now)

    def to_dict(self):
        return {
            'id': self.id, 'nickname': self.nickname,
            'phone': self.phone, 'occupation': self.occupation,
            'avatar': self.avatar, 'balance': self.balance
        }


class Merchant(db.Model):
    __tablename__ = 'merchants'
    id         = db.Column(db.Integer, primary_key=True)
    name       = db.Column(db.String(100), nullable=False, unique=True)
    logo       = db.Column(db.String(255), default='')
    type       = db.Column(db.String(30), default='综合')
    address    = db.Column(db.Text, default='')
    introduce = db.Column(db.Text, default='')
    phone      = db.Column(db.String(20), default='')
    rating     = db.Column(db.Float, default=5.0)
    password   = db.Column(db.String(256), nullable=False)
    is_active  = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.now)

    def to_dict(self):
        car_count = Car.query.filter_by(merchant_id=self.id, status=1).count()
        # 星级由旗下在售车辆评分的平均值决定
        from sqlalchemy import func
        avg_rating = db.session.query(func.avg(Car.rating)).filter(
            Car.merchant_id == self.id, Car.status == 1
        ).scalar()
        rating = round(float(avg_rating or 5.0), 1)
        return {
            'id': self.id, 'name': self.name, 'logo': self.logo,
            'type': self.type, 'address': self.address,
            'rating': rating, 'carCount': car_count
        }

    def to_admin_dict(self):
        """管理端：含联系方式等完整信息"""
        car_count = Car.query.filter_by(merchant_id=self.id, status=1).count()
        return {
            'id': self.id, 'name': self.name, 'logo': self.logo,
            'type': self.type, 'address': self.address, 'phone': self.phone,
            'rating': self.rating, 'isActive': self.is_active,
            'carCount': car_count,
            'createdAt': self.created_at.strftime('%Y-%m-%d %H:%M'),
        }


class Car(db.Model):
    __tablename__ = 'cars'
    id           = db.Column(db.Integer, primary_key=True)
    name         = db.Column(db.String(100), nullable=False)
    Merchantname = db.Column(db.String(100), nullable=False)
    category     = db.Column(db.Integer, default=1)   # 1经济 2豪华 3SUV 4商务 5新能源
    price        = db.Column(db.Float, nullable=False)
    origin_price = db.Column(db.Float, nullable=True)
    discount     = db.Column(db.Float, nullable=True)
    stock        = db.Column(db.Integer, default=1)
    seats        = db.Column(db.Integer, default=5)
    fuel         = db.Column(db.String(20), default='汽油')
    year         = db.Column(db.String(10), default='2024')
    displacement = db.Column(db.String(20), default='')
    tags         = db.Column(db.String(200), default='')  # JSON逗号分隔
    images       = db.Column(db.Text, default='')         # JSON逗号分隔
    description  = db.Column(db.Text, default='')
    rating       = db.Column(db.Float, default=5.0)
    orders_count = db.Column(db.Integer, default=0)
    merchant_id  = db.Column(db.Integer, db.ForeignKey('merchants.id'))
    status       = db.Column(db.Integer, default=1)  # 1上架 0下架
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.now)

    def to_dict(self, detail=False):
        merchant = Merchant.query.get(self.merchant_id)
        data = {
            'id': self.id, 'name': self.name,
            'category': self.category,
            'price': self.price, 'originPrice': self.origin_price,
            'discount': self.discount,
            'stock': self.stock, 'seats': self.seats,
            'fuel': self.fuel, 'rating': self.rating,
            'orders': self.orders_count,
            'tags': self.tags.replace('，', ',').split(',') if self.tags else [],
            'imageUrl': self.images.split(',')[0] if self.images else '',
            'merchantName': merchant.name if merchant else '',
            'merchantId': self.merchant_id,
            'status': self.status,
        }
        if detail:
            review_count = Review.query.filter_by(car_id=self.id).count()
            data.update({
                'reviewCount': review_count,
                'images': self.images.split(',') if self.images else [],
                'description': self.description,
                'merchantLogo': merchant.logo if merchant else '',
                'merchantAddr': merchant.address if merchant else '',
                'merchantType': merchant.type if merchant else '',
                'merchantRating': merchant.rating if merchant else 0,
                'merchantPhone':merchant.phone,
                'params': [
                    {'label':'座位','val':f'{self.seats}座'},
                    {'label':'燃料','val':self.fuel},
                    {'label':'变速','val':'自动'},
                    {'label':'排量','val':self.displacement},
                    {'label':'年份','val':self.year},
                    {'label':'颜色','val':'多色'},
                    {'label':'里程','val':'5000km'},
                    {'label':'保险','val':'全险'},
                ],
                'notices': [
                    '租赁须持有效驾照和身份证',
                    '取车时需缴纳押金',
                    '超时归还将按小时补差价',
                    '不允许跨省驾驶，请提前告知'
                ]
            })
        return data


class Order(db.Model):
    __tablename__ = 'orders'
    id           = db.Column(db.String(32), primary_key=True)
    user_id      = db.Column(db.Integer, db.ForeignKey('users.id'))
    merchant_id  = db.Column(db.Integer, db.ForeignKey('merchants.id'))
    Merchantname = db.Column(db.String(100), nullable=False)
    name         = db.Column(db.String(100), nullable=False)
    username     = db.Column(db.String(100), default='')
    total_price  = db.Column(db.Float, nullable=False)
    imagecar     = db.Column(db.String(255), default='')
    situation    = db.Column(db.String(20), default='')
    status       = db.Column(db.String(20), default='unpaid')
    # unpaid / paid / using / done / refunded / cancelled
    start_date   = db.Column(db.String(20), default='')
    end_date     = db.Column(db.String(20), default='')
    total_days   = db.Column(db.Integer, default=1)
    address      = db.Column(db.Text, default='')  # JSON
    remark       = db.Column(db.String(500), default='')
    order_method = db.Column(db.String(20), default='online')
    items        = db.Column(db.Text, default='')  # JSON
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.now)

    def to_dict(self):
        import json
        STATUS_TEXT = {
            'unpaid':'待支付','paid':'待取车','using':'使用中',
            'done':'已完成','refunded':'已退款','cancelled':'已取消'
        }
        STATUS_CLS = {
            'unpaid':'status-unpaid','paid':'status-paid','using':'status-using',
            'done':'status-done','refunded':'status-refunded','cancelled':'status-cancelled'
        }
        merchant = Merchant.query.get(self.merchant_id)
        return {
            'id': self.id,
            'merchantName': merchant.name if merchant else '',
            'totalPrice': self.total_price,
            'status': self.status,
            'statusText': STATUS_TEXT.get(self.status, self.status),
            'statusClass': STATUS_CLS.get(self.status, ''),
            'startDate': self.start_date,
            'endDate': self.end_date,
            'totalDays': self.total_days,
            'items': json.loads(self.items) if self.items else [],
            'createTime': self.created_at.strftime('%Y-%m-%d %H:%M') if self.created_at else '',
            'remark': self.remark
        }


class OrderItem(db.Model):
    __tablename__ = 'order_items'
    id       = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.String(32), db.ForeignKey('orders.id'))
    car_id   = db.Column(db.Integer, db.ForeignKey('cars.id'))
    days     = db.Column(db.Integer, default=1)
    price    = db.Column(db.Float, nullable=False)
    subtotal = db.Column(db.Float, nullable=False)


class Review(db.Model):
    __tablename__ = 'reviews'
    id         = db.Column(db.Integer, primary_key=True)
    user_id    = db.Column(db.Integer, db.ForeignKey('users.id'))
    car_id     = db.Column(db.Integer, db.ForeignKey('cars.id'))
    order_id   = db.Column(db.String(32), db.ForeignKey('orders.id'))
    rating     = db.Column(db.Integer, default=5)
    content    = db.Column(db.Text, default='')
    tags       = db.Column(db.String(200), default='')
    images     = db.Column(db.Text, default='')
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.now)

    def to_dict(self):
        user = User.query.get(self.user_id)
        return {
            'id': self.id,
            'nickname': user.nickname if user else '匿名',
            'avatar': user.avatar if user else '',
            'rating': self.rating,
            'starStr': '★' * self.rating + '☆' * (5 - self.rating),
            'content': self.content,
            'tags': self.tags.split(',') if self.tags else [],
            'images': self.images.split(',') if self.images else [],
            'date': self.created_at.strftime('%Y-%m-%d')
        }


class Announcement(db.Model):
    __tablename__ = 'announcements'
    id         = db.Column(db.Integer, primary_key=True)
    Merchantname = db.Column(db.String(100), nullable=False)
    content    = db.Column(db.String(500), nullable=False)
    type       = db.Column(db.String(20), default='notice')  # notice / promo
    is_active  = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, nullable=True, default=datetime.now)