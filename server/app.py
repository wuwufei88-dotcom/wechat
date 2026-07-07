# server/app.py
import os
from flask import Flask, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config
from models import db

def create_app():
    app = Flask(__name__, static_folder='.', static_url_path='')
    app.config.from_object(Config)

    # 启动时检查 .env 是否正确加载（不输出真实 key，避免泄露）
    app.logger.info(
        'AI_API_KEY configured=%s, AI_MODEL=%s, AI_API_URL=%s',
        bool(app.config.get('AI_API_KEY')),
        app.config.get('AI_MODEL', ''),
        app.config.get('AI_API_URL', '')
    )

    # 初始化扩展
    CORS(app, origins='*')
    db.init_app(app)
    JWTManager(app)

    # 注册蓝图
    from routes.auth    import auth_bp
    from routes.cars    import cars_bp
    from routes.orders  import orders_bp
    from routes.users   import users_bp
    from routes.ai_chat import ai_bp
    from routes.manage import manage_bp

    app.register_blueprint(auth_bp,   url_prefix='/api/auth')
    app.register_blueprint(cars_bp,   url_prefix='/api/cars')
    app.register_blueprint(orders_bp, url_prefix='/api/orders')
    app.register_blueprint(users_bp,  url_prefix='/api/users')
    app.register_blueprint(ai_bp,     url_prefix='/api/ai')
    app.register_blueprint(manage_bp,  url_prefix='/api/manage')

    @app.route('/login')
    def login_page():
        return send_from_directory('static/manage/pages', 'admin_login.html')


    # 初始化数据库并插入种子数据
    with app.app_context():
        db.create_all()
        _seed_data()

    return app

def _seed_data():
    """首次运行插入基础数据"""
    from models import Merchant, Car, Announcement
    from werkzeug.security import generate_password_hash

    if Merchant.query.count() > 0:
        return  # 已有数据则跳过

    # 商家种子数据（5 个商家，便于首页「全部/收起」展示）
    merchants = [
        Merchant(name='豪驰租车', logo='', type='豪华型',
                 address='北京市朝阳区建国路88号', phone='010-88001234',
                 rating=4.9, password='mer123'),
        Merchant(name='新能源之家', logo='', type='新能源',
                 address='北京市海淀区中关村大街1号', phone='010-88005678',
                 rating=4.8, password='mer123'),
        Merchant(name='惠民租车', logo='', type='经济型',
                 address='北京市西城区西单北大街120号', phone='010-88009999',
                 rating=4.7, password='mer123'),
        Merchant(name='畅行租车', logo='', type='商务型',
                 address='北京市东城区东长安街1号', phone='010-88001111',
                 rating=4.6, password='mer123'),
        Merchant(name='快捷租车', logo='', type='综合',
                 address='北京市丰台区南三环西路88号', phone='010-88002222',
                 rating=4.5, password='mer123'),
    ]
    db.session.add_all(merchants)
    db.session.flush()

    # 车辆种子数据（共 10 辆车，对应 images/cars 下 1-1~10-3；每商家 2 辆，商家头像用其首车首图）
    cars_data = [
        dict(name='宝马5系 2024款', category=2, price=688, origin_price=800,
             discount=8.6, stock=3, seats=5, fuel='汽油', year='2024',
             displacement='2.0T', tags='豪华,商务', merchant_id=merchants[0].id, Merchantname='豪驰租车'),
        dict(name='奔驰 C260', category=2, price=588, origin_price=660,
             discount=8.9, stock=2, seats=5, fuel='柴油', year='2023',
             tags='豪华,舒适', merchant_id=merchants[0].id, Merchantname='豪驰租车'),
        dict(name='特斯拉 Model 3', category=5, price=468, stock=5,
             seats=5, fuel='新能源', year='2024', tags='新能源,智能', merchant_id=merchants[1].id, Merchantname='新能源之家'),
        dict(name='比亚迪汉 EV', category=5, price=368, stock=4,
             seats=5, fuel='新能源', year='2024', tags='新能源,豪华', merchant_id=merchants[1].id, Merchantname='新能源之家'),
        dict(name='丰田汉兰达', category=3, price=398, stock=4,
             seats=7, fuel='汽油', year='2023', tags='SUV,家用', merchant_id=merchants[2].id, Merchantname='惠民租车'),
        dict(name='大众帕萨特', category=1, price=288, origin_price=320,
             discount=9.0, stock=8, seats=5, fuel='油电混合', year='2022',
             tags='经济,商务', merchant_id=merchants[2].id, Merchantname='惠民租车'),
        dict(name='奥迪 A6L', category=2, price=720, origin_price=850,
             discount=8.5, stock=2, seats=5, fuel='汽油', year='2024',
             tags='豪华,行政', merchant_id=merchants[3].id, Merchantname='畅行租车'),
        dict(name='本田思域', category=1, price=228, stock=10,
             seats=5, fuel='柴油', year='2022', tags='经济,年轻', merchant_id=merchants[3].id, Merchantname='畅行租车'),
        dict(name='别克 GL8', category=4, price=480, stock=4,
             seats=7, fuel='汽油', year='2023', tags='商务,MPV', merchant_id=merchants[4].id, Merchantname='快捷租车'),
        dict(name='理想 L9', category=5, price=650, stock=2,seats=6,
             fuel='油电混合', year='2024', tags='新能源,SUV,豪华', merchant_id=merchants[4].id, Merchantname='快捷租车'),
    ]
    for c in cars_data:
        db.session.add(Car(**c))

    # 公告种子数据
    announcements = [
        Announcement(Merchantname='豪驰租车', content='🎉 夏季特惠：豪华车系8折起，限时3天！', type='promo'),
        Announcement(Merchantname='新能源之家', content='📌 温馨提示：取车时请携带有效驾照和身份证'),
        Announcement(Merchantname='惠民租车', content='🆕 新增50辆特斯拉Model 3，支持自动驾驶'),
    ]
    db.session.add_all(announcements)
    db.session.commit()
    print('✅ 种子数据初始化完成')


if __name__ == '__main__':
    app = create_app()
    app.run(host='0.0.0.0', port=5000, debug=True)