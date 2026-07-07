# server/routes/auth.py
import os
import time
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from models import db, User, Merchant

auth_bp = Blueprint('auth', __name__)
ALLOWED_EXT = {'jpg', 'jpeg', 'png', 'gif'}

def ok(data=None, msg='success'):
    return jsonify({'code': 200, 'message': msg, 'data': data})

def err(msg, code=400):
    return jsonify({'code': code, 'message': msg}), code


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    phone = data.get('phone', '').strip()
    password = data.get('password', '').strip()
    nickname = data.get('nickname', '').strip()
    occupation = data.get('occupation', '')

    if not all([phone, password, nickname]):
        return err('请填写完整信息')
    if User.query.filter_by(phone=phone).first():
        return err('该手机号已注册')

    user = User(
        phone=phone,
        nickname=nickname,
        occupation=occupation,
        password=generate_password_hash(password)
    )
    db.session.add(user)
    db.session.commit()
    return ok(msg='注册成功')


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    phone = data.get('phone', '').strip()
    password = data.get('password', '').strip()

    user = User.query.filter_by(phone=phone, is_active=True).first()
    if not user or not check_password_hash(user.password, password):
        return err('手机号或密码错误')

    token = create_access_token(identity=str(user.id))
    return ok({'token': token, 'userInfo': user.to_dict()})


@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    """忘记密码：凭手机号设置新密码（需手机号已注册）"""
    data = request.get_json() or {}
    phone = (data.get('phone') or '').strip()
    password = (data.get('password') or '').strip()
    if not phone or not password:
        return err('请填写手机号和新密码')
    if len(password) < 6:
        return err('密码至少6位')
    user = User.query.filter_by(phone=phone, is_active=True).first()
    if not user:
        return err('该手机号未注册')
    user.password = generate_password_hash(password)
    db.session.commit()
    return ok(msg='密码已重置，请使用新密码登录')


@auth_bp.route('/merchant/register', methods=['POST'])
def merchant_register():
    """租赁商家/管理员注册（后台与小程序共用同一 merchants 表）"""
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    phone = (data.get('phone') or '').strip()
    password = (data.get('password') or '').strip()
    address = (data.get('address') or '').strip()
    mtype = (data.get('type') or '综合').strip()

    if not all([name, phone, password]):
        return err('请填写商家名称、账号（手机号）和密码')
    if Merchant.query.filter_by(phone=phone).first():
        return err('该账号已注册')

    merchant = Merchant(
        name=name,
        phone=phone,
        address=address,
        type=mtype,
        password=generate_password_hash(password),
    )
    db.session.add(merchant)
    db.session.commit()
    return ok({'merchantId': merchant.id}, msg='注册成功')


@auth_bp.route('/merchant/login', methods=['POST'])
def merchant_login():
    data = request.get_json()
    phone = data.get('phone', '').strip()
    password = data.get('password', '').strip()
    merchant = Merchant.query.filter_by(phone=phone, is_active=True).first()
    if not merchant or not check_password_hash(merchant.password, password):
        return err('账号或密码错误')
    token = create_access_token(identity=f'merchant_{merchant.id}')
    return ok({'token': token, 'merchantInfo': merchant.to_dict()})


@auth_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_profile():
    uid = int(get_jwt_identity())
    user = User.query.get_or_404(uid)
    return ok(user.to_dict())


@auth_bp.route('/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    uid = int(get_jwt_identity())
    user = User.query.get_or_404(uid)
    data = request.get_json()
    if 'nickname' in data:
        user.nickname = data['nickname']
    if 'occupation' in data:
        user.occupation = data['occupation']
    if 'avatar' in data:
        user.avatar = data['avatar']
    db.session.commit()
    return ok(user.to_dict())


@auth_bp.route('/avatar', methods=['POST'])
@jwt_required()
def upload_avatar():
    """上传头像：multipart/form-data，字段名 file"""
    uid = int(get_jwt_identity())
    user = User.query.get_or_404(uid)
    f = request.files.get('file') or request.files.get('avatar')
    if not f or not f.filename:
        return err('请选择图片')
    ext = (f.filename.rsplit('.', 1)[-1] or '').lower()
    if ext not in ALLOWED_EXT:
        ext = 'jpg'
    root = current_app.root_path
    upload_dir = os.path.join(root, 'static', 'avatars')
    os.makedirs(upload_dir, exist_ok=True)

    # 每次使用新文件名，避免 URL 不变导致小程序/浏览器强缓存仍显示旧图
    old_rel = (user.avatar or '').strip()
    if old_rel.startswith('/static/avatars/'):
        old_name = os.path.basename(old_rel.split('?')[0])
        old_path = os.path.join(upload_dir, old_name)
        if os.path.isfile(old_path):
            try:
                os.remove(old_path)
            except OSError:
                pass

    filename = f'{uid}_{int(time.time() * 1000)}.{ext}'
    filepath = os.path.join(upload_dir, filename)
    f.save(filepath)
    avatar_url = f'/static/avatars/{filename}'
    user.avatar = avatar_url
    db.session.commit()
    return ok({'avatar': avatar_url})
