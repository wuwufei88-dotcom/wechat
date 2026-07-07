import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import os
from flask import Flask, request, jsonify, Blueprint, send_from_directory
import pymysql
from pymysql.err import OperationalError
from PIL import Image

manage_bp = Blueprint('manage', __name__)

# 确保目录存在
os.makedirs("static/manage/img/analysis", exist_ok=True)

# 数据库配置（请根据你的实际环境修改）
DB_CONFIG = {
    'host': 'localhost',  # 数据库主机地址
    'port': 3306,  # 数据库端口
    'user': 'root',  # 数据库用户名
    'password': 'Wf134679@',  # 数据库密码
    'database': 'car_rental',  # 数据库名
    'charset': 'utf8mb4'  # 字符集
}

# 建立数据库连接的辅助函数
def get_db_connection():
    try:
        conn = pymysql.connect(**DB_CONFIG)
        return conn
    except OperationalError as e:
        print(f"数据库连接失败: {str(e)}")
        return None


# 时间筛选辅助函数（全局工具函数，放路由上面）
def get_time_condition(period):
    if period == "week":
        return " AND DATE(created_at) > DATE_SUB(CURDATE(), INTERVAL 7 DAY)"  #最近7天
    elif period == "month":
        return " AND DATE(created_at) > DATE_SUB(CURDATE(), INTERVAL 1 MONTH)"  #最近30天
    else:
        return ""

# 登录
@manage_bp.route('/log/admin_login', methods=['POST'])
def admin_login():
    try:
        # 获取前端传递的JSON数据
        data = request.get_json()
        username = data.get('username', '').strip()
        password = data.get('password', '').strip()

        # 连接数据库并验证账号密码
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            # %s是参数占位符
            sql = "SELECT name FROM `merchants` WHERE name = %s AND password = %s"
            # 把username和password传入 SQL 的占位符，替换后执行查询
            cursor.execute(sql, (username, password))
            result = cursor.fetchone()

            if result:
                # 登录成功
                return jsonify({
                    "code": 200,
                    "msg": "登录成功",
                    "data": result
                })
            else:
                # 登录失败
                return jsonify({
                    "code": 401,
                    "msg": "用户名或密码错误"
                })

    except Exception as e:
        # 其他异常处理
        print(f"登录接口异常: {str(e)}")
        return jsonify({
            "code": 500,
            "msg": "服务器内部错误"
        })
    finally:
        if 'conn' in locals():
            conn.close()

@manage_bp.route('/log/admin_register', methods=['POST'])
def admin_register():
    try:
        # 获取前端传递的JSON数据（和登录保持一致）
        data = request.get_json()
        username = data.get('username', '').strip()
        password = data.get('password', '').strip()

        # 连接数据库
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            # 检查用户名是否已存在（避免重复注册）
            check_sql = "SELECT name FROM `merchants` WHERE name = %s"
            cursor.execute(check_sql, (username,))
            exist_user = cursor.fetchone()

            if exist_user:
                return jsonify({
                    "code": 409,  # 409 = 冲突
                    "msg": "该商户名已被注册"
                })
            # 插入注册数据
            insert_sql = "INSERT INTO `merchants` (name, password, created_at) VALUES (%s, %s, NOW())"
            cursor.execute(insert_sql, (username, password))
            # 提交事务（必须加，否则数据不会真正写入数据库）
            conn.commit()

            # 注册成功
            return jsonify({
                "code": 200,
                "msg": "商家注册成功"
            })

    except Exception as e:
        print(f"注册接口异常: {str(e)}")
        return jsonify({
            "code": 500,
            "msg": "服务器内部错误"
        })
    finally:
        if 'conn' in locals():
            conn.close()

#个人信息操作
@manage_bp.route('/person/query_admin', methods=['POST'])
def query_admin():
    try:
        data = request.get_json()
        username = data.get('username', '').strip()

        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            sql = "SELECT * FROM `merchants` WHERE name = %s"
            cursor.execute(sql, (username,))
            admin_info = cursor.fetchone()

            if not admin_info:
                return jsonify({
                    "code": 404,
                    "msg": "用户不存在",
                    "data": {}
                })

            return jsonify({
                "code": 200,
                "msg": "获取成功",
                "data": admin_info
            })

    except Exception as e:
        print(f"查询商家信息错误: {str(e)}")
        return jsonify({
            "code": 500,
            "msg": "服务器错误"
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/person/delete_admin', methods=['POST'])
def delete_admin():
    try:
        data = request.get_json()
        username = data.get('username', '').strip()

        # 校验用户名是否为空
        if not username:
            return jsonify({
                "code": 400,
                "msg": "用户名不能为空"
            })

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            # 检查用户是否存在
            check_sql = "SELECT * FROM `merchants` WHERE name = %s"
            cursor.execute(check_sql, (username,))
            admin_info = cursor.fetchone()

            if not admin_info:
                return jsonify({
                    "code": 404,
                    "msg": "用户不存在",
                    "data": None
                })

            # 执行删除
            delete_sql = "DELETE FROM `merchants` WHERE name = %s"
            cursor.execute(delete_sql, (username,))
            conn.commit()

        # 返回成功
        return jsonify({
            "code": 200,
            "msg": "账号注销成功",
            "data": None
        })

    except Exception as e:
        print(f"注销账号错误: {str(e)}")
        return jsonify({
            "code": 500,
            "msg": "服务器错误"
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/person/update_admin', methods=['POST'])
def update_admin():
    try:
        id = request.form.get('id', '').strip()
        name = request.form.get('name', '').strip()
        password = request.form.get('password', '').strip()
        type = request.form.get('type', '').strip()
        phone = request.form.get('phone', '').strip()
        address = request.form.get('address', '').strip()
        introduce = request.form.get('introduce', '').strip()
        avatar = request.files.get('logo', None)

        if not name:
            return jsonify({"code": 400, "msg": "用户名不能为空"})

        conn = get_db_connection()
        if not conn:
            return jsonify({"code": 500, "msg": "数据库连接失败"})

        # 头像保存
        avatar_path = None
        if avatar:
            import uuid
            ext = avatar.filename.split('.')[-1]
            filename = f"{uuid.uuid4().hex[:10]}.{ext}"
            save_path = f"static/manage/img/avatar/{filename}"
            avatar.save(save_path)
            avatar_path = f"avatar/{filename}"

            # 转成 JPG 并保存到前端目录
            if id:  # 必须有 id 才能生成 {id}-1.jpg
                try:
                    # 打开刚才保存的图片文件
                    img = Image.open(save_path)

                    # 如果是透明图（png/webp），转成 RGB 模式
                    if img.mode in ('RGBA', 'P'):
                        img = img.convert('RGB')

                    # 目标路径：car_rental/images/merchants/{id}-1.jpg
                    target_dir = "../car_rental/images/merchants"

                    target_path = os.path.join(target_dir, f"{id}-1.jpg")
                    img.save(target_path, "JPEG", quality=90)
                except Exception as e:
                    print("图片转存失败:", e)

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            if avatar_path:
                sql = """
                    UPDATE `merchants` 
                    SET password=%s, type=%s, phone=%s, introduce=%s, address=%s, logo=%s
                    WHERE name=%s
                """
                cursor.execute(sql, (password, type, phone, introduce, address, avatar_path, name))
            else:
                sql = """
                    UPDATE `merchants` 
                    SET password=%s, type=%s, phone=%s, introduce=%s, address=%s
                    WHERE name=%s
                """
                cursor.execute(sql, (password, type, phone, introduce, address, name))

            conn.commit()

        return jsonify({"code": 200, "msg": "修改成功", "data": None})

    except Exception as e:
        print(f"修改错误: {str(e)}")
        return jsonify({"code": 500, "msg": "服务器错误"})

    finally:
        if 'conn' in locals():
            conn.close()

#车辆信息操作
@manage_bp.route('/car/query_car', methods=['POST'])
def query_car():
    try:
        # 获取前端传的商户名（你前端要传 username 字段）
        data = request.get_json() or {}
        username = data.get('username', '').strip()

        # 连接数据库
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            if username:
                sql = "SELECT * FROM `cars` WHERE Merchantname = %s"
                cursor.execute(sql, (username,))
            else:
                sql = "SELECT * FROM `cars`"
                cursor.execute(sql)

            car_list = cursor.fetchall()

        return jsonify({
            "code": 200,
            "msg": "查询成功",
            "data": car_list
        })

    except Exception as e:
        print("查询错误：", e)
        return jsonify({
            "code": 500,
            "msg": "查询失败",
            "data": []
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/car/add_car', methods=['POST'])
def add_car():
    try:
        # 获取前端FormData数据
        id = request.form.get('id', '').strip()
        Merchantname = request.form.get('Merchantname', '').strip()
        name = request.form.get('name', '').strip()
        seats = request.form.get('seats', '').strip()
        year = request.form.get('year', '').strip()
        tag= request.form.get('tags', '').strip()
        displacement = request.form.get('displacement', '').strip()
        discount = request.form.get('discount', '').strip()
        fuel = request.form.get('fuel', '').strip()
        origin_price = request.form.get('origin_price', '').strip()
        stock = request.form.get('stock', '').strip()
        images = request.files.get('images', None)

        # 数据校验
        if not Merchantname:
            return jsonify({"code": 400, "msg": "用户名不能为空"})
        if not name:
            return jsonify({"code": 400, "msg": "汽车品牌不能为空"})
        if not year:
            return jsonify({"code": 400, "msg": "生产年份不能为空"})
        if not tag:
            return jsonify({"code": 400, "msg": "类别标签不能为空"})
        if not displacement:
            return jsonify({"code": 400, "msg": "排放量不能为空"})
        if not seats or not seats.isdigit() or int(seats) < 1:
            return jsonify({"code": 400, "msg": "座位数必须为大于0的整数"})
        if not fuel:
            return jsonify({"code": 400, "msg": "燃油类型不能为空"})
        if not origin_price or float(origin_price) < 0:
            return jsonify({"code": 400, "msg": "日租价格必须为大于等于0的数"})
        if not discount or float(discount) < 0:
            return jsonify({"code": 400, "msg": "折扣必须为大于等于0的数"})
        if not stock or not stock.isdigit() or int(stock) < 0:
            return jsonify({"code": 400, "msg": "库存数量必须为大于等于0的整数"})
        if not images:
            return jsonify({"code": 400, "msg": "车辆图片不能为空"})

        #计算实际价格
        if float(discount) > 0:
            price = round(float(origin_price) * (float(discount) * 0.1), 1)
        else:
            price = round(float(origin_price), 1)
        tags = tag.replace('，', ',')

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({"code": 500, "msg": "数据库连接失败"})

        # 保存车辆图片（和车辆列表路径格式统一：car_images/xxx.jpeg）
        import uuid
        ext = images.filename.split('.')[-1]
        filename = f"{uuid.uuid4().hex[:10]}.{ext}"
        # 服务器保存路径
        save_path = f"static/manage/img/car_images/{filename}"
        # 数据库存储路径（和前端渲染格式一致）
        car_image_path = f"car_images/{filename}"
        images.save(save_path)

        # 转成 JPG 并保存到前端目录
        if id:  # 必须有 id 才能生成 {id}-1.jpg
            try:
                # 打开刚才保存的图片文件
                img = Image.open(save_path)

                # 如果是透明图（png/webp），转成 RGB 模式
                if img.mode in ('RGBA', 'P'):
                    img = img.convert('RGB')

                # 目标路径：car_rental/images/merchants/{id}-1.jpg
                target_dir = "../car_rental/images/cars"
                rid = int(id) + 1
                target_path = os.path.join(target_dir, f"{rid}-1.jpg")
                img.save(target_path, "JPEG", quality=90)
            except Exception as e:
                print("图片转存失败:", e)

        # 插入数据库
        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            # 检查商户是否存在
            check_sql = "SELECT * FROM `merchants` WHERE name = %s"
            cursor.execute(check_sql, (Merchantname,))
            admin_info = cursor.fetchone()
            merchant_id = admin_info['id']


            sql = """
                INSERT INTO `cars` 
                (Merchantname, name, price, origin_price, discount, stock, seats, fuel, year, displacement, tags, images, merchant_id, status, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
            """
            params = (Merchantname, name, price, origin_price, discount, stock, seats, fuel, year, displacement, tags, car_image_path, merchant_id, 1)
            cursor.execute(sql, params)
            conn.commit()

        # 返回成功
        return jsonify({
            "code": 200,
            "msg": "汽车上架成功",
            "data": None
        })

    except Exception as e:
        print(f"新增车辆错误: {str(e)}")
        return jsonify({"code": 500, "msg": "服务器错误"})
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/car/batch_delete_car', methods=['POST'])
def batch_delete_car():
    try:
        # 获取前端传过来的 ids 数组（选中的车辆ID）
        data = request.get_json() or {}
        ids = data.get('ids', [])  # 前端传的 selectedCarIds

        # 校验参数：如果没有选中任何ID，直接返回错误
        if not ids or not isinstance(ids, list):
            return jsonify({
                "code": 400,
                "msg": "请选择要删除的车辆",
                "data": []
            })

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            # 拼接批量删除 SQL：使用 IN 语法删除多个 id
            placeholders = ', '.join(['%s'] * len(ids))

            # 先删订单项！！！
            sqlitem = f"DELETE FROM `order_items` WHERE car_id IN ({placeholders})"
            cursor.execute(sqlitem, tuple(ids))

            #再删订单
            sql = f"DELETE FROM `cars` WHERE id IN ({placeholders})"
            # 执行删除
            cursor.execute(sql, tuple(ids))

            # 提交事务（必须！否则数据库不会真正删除）
            conn.commit()

            # 删除成功，返回受影响行数
            return jsonify({
                "code": 200,
                "msg": f"批量删除成功，共删除 {cursor.rowcount} 条",
                "data": []
            })

    except Exception as e:
        print("批量删除错误：", e)
        return jsonify({
            "code": 500,
            "msg": "批量删除失败",
            "data": []
        })
    finally:
        # 无论成功失败，最后都关闭数据库连接
        if 'conn' in locals():
            conn.close()


@manage_bp.route("/car/queryid_car", methods=["POST"])
def queryid_car():
    try:
        # 获取参数
        data = request.get_json() or {}
        car_id = data.get("id", '').strip()

        # 参数校验
        if not car_id:
            return jsonify({
                "code": 400,
                "msg": "车辆ID不能为空",
                "data": None
            })

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败",
                "data": None
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            sql = "SELECT * FROM `cars` WHERE id = %s"
            cursor.execute(sql, (car_id,))
            car = cursor.fetchone()

            return jsonify({
                "code": 200,
                "msg": "查询成功",
                "data": car
            })

    except Exception as e:
        print("查询车辆错误：", e)
        return jsonify({
            "code": 500,
            "msg": "查询车辆信息失败",
            "data": None
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route("/car/update_car", methods=["POST"])
def update_car():
    try:
        # 获取表单数据
        car_id = request.form.get("id", '').strip()
        name = request.form.get('name', '').strip()
        seats = request.form.get('seats', '').strip()
        year = request.form.get('year', '').strip()
        tag = request.form.get('tags', '').strip()
        displacement = request.form.get('displacement', '').strip()
        discount = request.form.get('discount', '').strip()
        fuel = request.form.get('fuel', '').strip()
        origin_price = request.form.get('origin_price', '').strip()
        stock = request.form.get('stock', '').strip()
        images = request.files.get('images', None)

        # 数据校验
        if not car_id:
            return jsonify({"code": 400, "msg": "ID不能为空"})
        if not name:
            return jsonify({"code": 400, "msg": "汽车品牌不能为空"})
        if not year:
            return jsonify({"code": 400, "msg": "生产年份不能为空"})
        if not tag:
            return jsonify({"code": 400, "msg": "类别标签不能为空"})
        if not displacement:
            return jsonify({"code": 400, "msg": "排放量不能为空"})
        if not seats or not seats.isdigit() or int(seats) < 1:
            return jsonify({"code": 400, "msg": "座位数必须为大于0的整数"})
        if not fuel:
            return jsonify({"code": 400, "msg": "燃油类型不能为空"})
        if not origin_price or float(origin_price) < 0:
            return jsonify({"code": 400, "msg": "日租价格必须为大于等于0的数"})
        if not discount or float(discount) < 0:
            return jsonify({"code": 400, "msg": "折扣必须为大于等于0的数"})
        if not stock or not stock.isdigit() or int(stock) < 0:
            return jsonify({"code": 400, "msg": "库存数量必须为大于等于0的整数"})

        # 计算实际价格
        if float(discount) > 0:
            price = round(float(origin_price) * (float(discount) * 0.1), 1)
        else:
            price = round(float(origin_price), 1)
        tags = tag.replace('，', ',')

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })
        car_image_path = None
        if images and images.filename:
            # 有图片才保存 + 拼接图片路径
            import uuid
            ext = images.filename.split('.')[-1]
            filename = f"{uuid.uuid4().hex[:10]}.{ext}"
            save_path = f"static/manage/img/car_images/{filename}"
            car_image_path = f"car_images/{filename}"
            images.save(save_path)

            # 转成 JPG 并保存到前端目录
            if car_id:  # 必须有 id 才能生成 {id}-1.jpg
                try:
                    # 打开刚才保存的图片文件
                    img = Image.open(save_path)

                    # 如果是透明图（png/webp），转成 RGB 模式
                    if img.mode in ('RGBA', 'P'):
                        img = img.convert('RGB')

                    # 目标路径：car_rental/images/merchants/{id}-1.jpg
                    target_dir = "../car_rental/images/cars"
                    target_path = os.path.join(target_dir, f"{car_id}-1.jpg")
                    img.save(target_path, "JPEG", quality=90)
                except Exception as e:
                    print("图片转存失败:", e)

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            if car_image_path:
                # 有图片 → 更新包含图片
                sql = """
                        UPDATE `cars` SET name=%s, seats=%s, year=%s, tags=%s, displacement=%s, discount=%s, fuel=%s, origin_price=%s, stock=%s, price=%s, images=%s
                        WHERE id=%s
                """
                params = (name, seats, year, tags, displacement, discount, fuel, origin_price, stock, price, car_image_path, car_id)
            else:
                # 没有图片 → 不更新图片
                sql = """
                        UPDATE `cars` SET name=%s, seats=%s, year=%s, tags=%s, displacement=%s, discount=%s, fuel=%s, origin_price=%s, stock=%s, price=%s
                        WHERE id=%s
                """
                params = (name, seats, year, tags, displacement, discount, fuel, origin_price, stock, price, car_id)

            # 执行 SQL
            cursor.execute(sql, params)
            conn.commit()

            return jsonify({
                "code": 200,
                "msg": "车辆信息修改成功",
                "data": []
            })

    except Exception as e:
        print("修改车辆错误：", e)
        return jsonify({
            "code": 500,
            "msg": "修改车辆信息失败",
            "data": []
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/car/delete_car', methods=['POST'])
def delete_car():
    try:
        data = request.get_json() or {}
        car_id = data.get("id")

        if not car_id:
            return jsonify({"code": 400, "msg": "车辆ID不能为空", "data": []})

        conn = get_db_connection()
        if not conn:
            return jsonify({"code": 500, "msg": "数据库连接失败"})

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            # 先删订单项！！！
            cursor.execute("DELETE FROM `order_items` WHERE car_id = %s", (car_id,))
            #再删车辆
            sql = "DELETE FROM `cars` WHERE id= %s"
            cursor.execute(sql, (car_id,))
            conn.commit()

        return jsonify({"code": 200, "msg": "删除成功", "data": []})

    except Exception as e:
        print("删除车辆错误：", e)
        return jsonify({"code": 500, "msg": "删除失败", "data": []})
    finally:
        if 'conn' in locals():
            conn.close()

#订单信息操作
@manage_bp.route('/order/query_order', methods=['POST'])
def query_order():
    try:
        # 获取前端传的商户名（你前端要传 username 字段）
        data = request.get_json() or {}
        Merchantname = data.get('username', '').strip()
        situation = data.get('situation', '').strip()

        # 连接数据库
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        status_map = {
            "待支付订单": "待支付",
            "待取车订单": "待取车",
            "租赁中订单": "租赁中",
            "已完成订单": "已完成",
            "已取消订单": "已取消",
            "已退款订单": "已退款"
        }

        real_situation = status_map.get(situation, "")

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            if real_situation == "":  #全部订单
                sql = "SELECT * FROM `orders` WHERE Merchantname LIKE CONCAT('%%', %s, '%%')"
                cursor.execute(sql, (Merchantname,))
            else:
                sql = "SELECT * FROM `orders` WHERE Merchantname LIKE CONCAT('%%', %s, '%%') AND situation = %s"
                cursor.execute(sql, (Merchantname, real_situation))

            order_list = cursor.fetchall()

        return jsonify({
            "code": 200,
            "msg": "查询成功",
            "data": order_list
        })

    except Exception as e:
        print("查询错误：", e)
        return jsonify({
            "code": 500,
            "msg": "查询失败",
            "data": []
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/order/batch_delete_order', methods=['POST'])
def batch_delete_order():
    try:
        # 获取前端传过来的 ids 数组（选中的车辆ID）
        data = request.get_json() or {}
        ids = data.get('ids', [])  # 前端传的 selectedCarIds

        # 校验参数：如果没有选中任何ID，直接返回错误
        if not ids or not isinstance(ids, list):
            return jsonify({
                "code": 400,
                "msg": "请选择要删除的车辆",
                "data": []
            })

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            # 拼接批量删除 SQL：使用 IN 语法删除多个 id
            placeholders = ', '.join(['%s'] * len(ids))

            # 先删订单项！！！
            sqlitem = f"DELETE FROM `order_items` WHERE order_id IN ({placeholders})"
            cursor.execute(sqlitem, tuple(ids))

            #再删订单
            sql = f"DELETE FROM `orders` WHERE id IN ({placeholders})"
            # 执行删除
            cursor.execute(sql, tuple(ids))

            # 提交事务（必须！否则数据库不会真正删除）
            conn.commit()

            # 删除成功，返回受影响行数
            return jsonify({
                "code": 200,
                "msg": f"批量删除成功，共删除 {cursor.rowcount} 条",
                "data": []
            })

    except Exception as e:
        print("批量删除错误：", e)
        return jsonify({
            "code": 500,
            "msg": "批量删除失败",
            "data": []
        })
    finally:
        # 无论成功失败，最后都关闭数据库连接
        if 'conn' in locals():
            conn.close()


@manage_bp.route("/order/queryid_order", methods=["POST"])
def queryid_order():
    try:
        # 获取参数
        data = request.get_json() or {}
        order_id = data.get("id", '').strip()

        # 参数校验
        if not order_id:
            return jsonify({
                "code": 400,
                "msg": "车辆ID不能为空",
                "data": None
            })

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败",
                "data": None
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            sql = "SELECT * FROM `orders` WHERE id = %s"
            cursor.execute(sql, (order_id,))
            order = cursor.fetchone()

            return jsonify({
                "code": 200,
                "msg": "查询成功",
                "data": order
            })

    except Exception as e:
        print("查询车辆错误：", e)
        return jsonify({
            "code": 500,
            "msg": "查询车辆信息失败",
            "data": None
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route("/order/update_order", methods=["POST"])
def update_order():
    try:
        # 获取表单数据
        data = request.get_json() or {}
        order_id = data.get("id", '').strip()
        situation = data.get('situation', '').strip()

        map = {
            '待支付':'unpaid',
            '待取车':'paid',
            '租赁中':'using',
            '已完成':'done',
            '已退款':'refunded',
            '已取消':'cancelled'
        }
        status=map.get(situation,'')
        # 数据校验
        if not order_id:
            return jsonify({"code": 400, "msg": "订单号不能为空"})
        if not situation:
            return jsonify({"code": 400, "msg": "订单状态不能为空"})

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            sql = "UPDATE `orders` SET situation=%s, status=%s WHERE id=%s"
            params = (situation, status, order_id)
            # 执行 SQL
            cursor.execute(sql, params)
            conn.commit()

            return jsonify({
                "code": 200,
                "msg": "订单信息修改成功",
                "data": []
            })

    except Exception as e:
        print("修改订单错误：", e)
        return jsonify({
            "code": 500,
            "msg": "修改订单信息失败",
            "data": []
        })
    finally:
        if 'conn' in locals():
            conn.close()


@manage_bp.route('/order/delete_order', methods=['POST'])
def delete_order():
    try:
        data = request.get_json() or {}
        order_id = data.get("id")

        if not order_id:
            return jsonify({"code": 400, "msg": "订单号不能为空", "data": []})

        conn = get_db_connection()
        if not conn:
            return jsonify({"code": 500, "msg": "数据库连接失败"})

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            # 先删订单项！！！
            cursor.execute("DELETE FROM `order_items` WHERE order_id = %s", (order_id,))
            # 再删订单
            sql = "DELETE FROM `orders` WHERE id= %s"
            cursor.execute(sql, (order_id,))
            conn.commit()

        return jsonify({"code": 200, "msg": "删除成功", "data": []})

    except Exception as e:
        print("删除订单错误：", e)
        return jsonify({"code": 500, "msg": "删除失败", "data": []})
    finally:
        if 'conn' in locals():
            conn.close()

#公告信息操作
@manage_bp.route("/announce/query", methods=["POST"])
def query_announce():
    try:
        # 获取前端传的商户名
        data = request.get_json() or {}
        username = data.get('username', '').strip()

        # 连接数据库
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            sql = "SELECT * FROM `announcements` WHERE Merchantname = %s"
            cursor.execute(sql, (username,))
            announce_list = cursor.fetchall()

        return jsonify({
            "code": 200,
            "msg": "查询成功",
            "data": announce_list
        })

    except Exception as e:
        print("查询错误：", e)
        return jsonify({
            "code": 500,
            "msg": "查询失败",
            "data": []
        })
    finally:
        if 'conn' in locals():
            conn.close()

@manage_bp.route("/announce/add", methods=["POST"])
def add_announce():
    try:
        # 获取前端数据
        data = request.get_json() or {}
        Merchantname = data.get('username', '').strip()
        content = data.get('content', '').strip()
        type = data.get('type', '').strip()
        is_active = data.get('is_active', '').strip()

        # 数据校验
        if not Merchantname:
            return jsonify({"code": 400, "msg": "商户名不能为空"})
        if not content:
            return jsonify({"code": 400, "msg": "公告内容不能为空"})
        if not type:
            return jsonify({"code": 400, "msg": "公告类型不能为空"})
        if not is_active:
            return jsonify({"code": 400, "msg": "状态不能为空"})

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({"code": 500, "msg": "数据库连接失败"})

        # 插入数据库
        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            sql = """
                INSERT INTO `announcements` (Merchantname, content, type, is_active, created_at)
                VALUES (%s, %s, %s, %s, NOW())
            """
            cursor.execute(sql, (Merchantname, content, type, is_active))
            conn.commit()

        # 返回成功
        return jsonify({
            "code": 200,
            "msg": "公告发布成功",
            "data": None
        })

    except Exception as e:
        print(f"新增公告错误: {str(e)}")
        return jsonify({"code": 500, "msg": "服务器错误"})
    finally:
        if 'conn' in locals():
            conn.close()

@manage_bp.route("/announce/query_byid", methods=["POST"])
def queryid_announce():
    try:
        # 获取参数
        data = request.get_json() or {}
        announce_id = data.get("id")

        # 参数校验
        if not announce_id:
            return jsonify({
                "code": 400,
                "msg": "公告ID不能为空",
                "data": None
            })

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败",
                "data": None
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            sql = "SELECT * FROM `announcements` WHERE id = %s"
            cursor.execute(sql, (announce_id,))
            announce = cursor.fetchone()

            return jsonify({
                "code": 200,
                "msg": "查询成功",
                "data": announce
            })

    except Exception as e:
        print("查询公告错误：", e)
        return jsonify({
            "code": 500,
            "msg": "查询公告信息失败",
            "data": None
        })
    finally:
        if 'conn' in locals():
            conn.close()

@manage_bp.route("/announce/update", methods=["POST"])
def update_announce():
    try:
        # 获取表单数据
        data = request.get_json() or {}
        announce_id = data.get("id", '').strip()
        username = data.get('username', '').strip()
        content = data.get('content', '').strip()
        type = data.get('type', '').strip()
        is_active = data.get('is_active', '').strip()

        # 数据校验
        if not announce_id:
            return jsonify({"code": 400, "msg": "公告ID不能为空"})
        if not username:
            return jsonify({"code": 400, "msg": "商户名不能为空"})
        if not content:
            return jsonify({"code": 400, "msg": "公告内容不能为空"})
        if not type:
            return jsonify({"code": 400, "msg": "公告类型不能为空"})
        if not is_active:
            return jsonify({"code": 400, "msg": "状态不能为空"})

        # 数据库连接
        conn = get_db_connection()
        if not conn:
            return jsonify({
                "code": 500,
                "msg": "数据库连接失败"
            })

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:

            sql = """
                        UPDATE `announcements` SET Merchantname=%s, content=%s, type=%s, is_active=%s
                        WHERE id=%s
                    """
            params = (username, content, type, is_active, announce_id)

            # 执行 SQL
            cursor.execute(sql, params)
            conn.commit()

            return jsonify({
                "code": 200,
                "msg": "公告信息修改成功",
                "data": []
            })

    except Exception as e:
        print("修改公告错误：", e)
        return jsonify({
            "code": 500,
            "msg": "修改公告信息失败",
            "data": []
        })
    finally:
        if 'conn' in locals():
            conn.close()

@manage_bp.route("/announce/delete", methods=["POST"])
def delete_announce():
    try:
        data = request.get_json() or {}
        announce_id = data.get("id")

        if not announce_id:
            return jsonify({"code": 400, "msg": "公告ID不能为空", "data": []})

        conn = get_db_connection()
        if not conn:
            return jsonify({"code": 500, "msg": "数据库连接失败"})

        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            sql = "DELETE FROM `announcements` WHERE id= %s"
            cursor.execute(sql, (announce_id,))
            conn.commit()

        return jsonify({"code": 200, "msg": "删除成功", "data": []})

    except Exception as e:
        print("删除公告错误：", e)
        return jsonify({"code": 500, "msg": "删除失败", "data": []})
    finally:
        if 'conn' in locals():
            conn.close()

#营收分析
@manage_bp.route("/report/analyze", methods=["POST"])
def analyze():
    data = request.get_json()
    username = data.get("username")
    period = data.get("period", "all")  # 时间范围

    #获得时间范围（中文）
    period_map={
        "all":"全部时间",
        "week":"近7天",
        "month":"本月"
    }
    real_period=period_map.get(period)

    # ====== 获取时间筛选SQL ======
    time_sql = get_time_condition(period)

    conn = get_db_connection()
    if not conn:
        return jsonify({"code": 500, "msg": "数据库连接失败"})

    cursor = conn.cursor(pymysql.cursors.DictCursor)

    # ========== 1 基础营收（支持时间筛选） ==========
    cursor.execute(f"""
        SELECT SUM(total_price) AS total, COUNT(*) AS orders
        FROM `orders` WHERE Merchantname LIKE CONCAT('%%', %s, '%%') {time_sql}
    """, (username,))
    basic = cursor.fetchone()
    total_income = round(basic["total"] or 0, 2)  # 总营收
    total_orders = basic["orders"] or 0  # 总订单数

    cursor.execute(f"""
        SELECT DATEDIFF(MAX(created_at), MIN(created_at)) + 1 AS days
        FROM `orders` WHERE Merchantname LIKE CONCAT('%%', %s, '%%') {time_sql}
    """, (username,))
    days = cursor.fetchone()["days"] or 1
    avg_income = round(total_income / days, 2)  # 日均收入

    # ========== 2 车辆使用排行 ==========
    cursor.execute(f"""
        SELECT name, COUNT(*) AS cnt FROM `orders`
        WHERE Merchantname LIKE CONCAT('%%', %s, '%%') {time_sql}
        GROUP BY brand ORDER BY cnt DESC
    """, (username,))  #ORDER BY cnt DESC:次数从高到低排序
    use_data = cursor.fetchall()
    brands = [d["name"] for d in use_data]
    use_counts = [d["cnt"] for d in use_data]

    # ========== 4 新能源/燃油占比 ==========
    cursor.execute(f"""
        SELECT fuel, COUNT(*) AS cnt FROM `orders`
        JOIN `cars` ON `orders`.name LIKE CONCAT('%%', `cars`.name, '%%')
        WHERE `orders`.Merchantname LIKE CONCAT('%%', %s, '%%')
        GROUP BY fuel
    """, (username,))
    fuel_data = cursor.fetchall()
    fuel_types = [f["fuel"] for f in fuel_data]
    fuel_counts = [f["cnt"] for f in fuel_data]

    #查看当前时间范围是否有订单数据
    if real_period == "近7天":
        if total_orders == 0 or total_income == 0:
            return jsonify({"code": 400, "msg": "近7天未查询到相关订单数据，请扩大时间范围重新分析！"})
    elif real_period == "本月":
        if total_orders == 0 or total_income == 0:
            return jsonify({"code": 400, "msg": "本月未查询到相关订单数据，请扩大时间范围重新分析！"})
    else:
        if total_orders == 0 or total_income == 0:
            return jsonify({"code": 400, "msg": "未查询到相关订单数据，请查看是否有订单数据！"})

    # ====== 生成对应图表 =======
    plt.rcParams['font.sans-serif'] = ['SimHei']

    # 车辆利用率
    plt.figure(figsize=(8, 4))
    plt.bar(brands, use_counts, color="#4285F4")
    plt.title(f"车辆利用率排行 ({real_period})")
    plt.savefig("static/manage/img/analysis/use_rate.png", dpi=100, bbox_inches="tight")
    plt.close()

    # 车型偏好
    plt.figure(figsize=(7, 7))
    plt.pie(use_counts, labels=brands, autopct="%1.1f%%")
    plt.title(f"租客车型偏好 ({real_period})")
    plt.savefig("static/manage/img/analysis/favorite.png", dpi=100, bbox_inches="tight")
    plt.close()

    # 能源占比
    plt.figure(figsize=(7, 7))
    plt.pie(fuel_counts, labels=fuel_types, autopct="%1.1f%%")
    plt.title(f"能源类型租赁占比 ({real_period})")
    plt.savefig("static/manage/img/analysis/fuel.png", dpi=100, bbox_inches="tight")
    plt.close()

    # ========== 5 智能建议 ==========
    top_car = brands[0] if brands else "无"
    suggestion = f"""
    【运营分析报告】
    • 统计范围：{real_period}
    • 最受欢迎车型：{top_car}
    • 总营收：¥{total_income}，订单：{total_orders} 单
    • 日均收入：¥{avg_income}
    • 建议：重点采购热门车型，优化库存结构
    """

    conn.close()

    return jsonify({
        "code": 200,
        "msg": "分析完成",
        "data": {
            "total_income": total_income,
            "total_orders": total_orders,
            "avg_income": avg_income,
            "suggestion": suggestion.strip()
        }
    })


