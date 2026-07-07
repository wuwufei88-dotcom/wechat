# server/routes/ai_chat.py
import os
import requests
import base64
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import User, Car

ALLOWED_EXT = {'jpg', 'jpeg', 'png', 'gif'}

ai_bp = Blueprint('ai', __name__)

def _parse_ai_json_or_error(resp, context='AI'):
    """
    DeepSeek 可能在失败时返回 HTML/纯文本。
    这里统一把“非 JSON 的响应”变成可读的错误信息，避免 Expecting value。
    """
    try:
        return resp.json()
    except Exception:
        # 有些情况下 resp.text 为空（例如压缩/内容类型异常），兜底取 bytes
        raw_text = resp.text or ''
        if not raw_text:
            try:
                raw_text = resp.content.decode('utf-8', errors='ignore')
            except Exception:
                raw_text = ''
        return {
            '_non_json': True,
            'status_code': resp.status_code,
            'text': (raw_text or '')[:800],
            'context': context
        }

SYSTEM_PROMPT = """你是“驭境出行”平台的AI智能助手，名叫小驭。
你需要解答租车流程/价格/政策问题，并根据用户需求推荐合适车型。
回复中不要使用 Markdown 标题/列表符号，不要出现 #、*、** 等格式符号。

当你要推荐车型时，在回复末尾额外包含如下 JSON 块：
```recommend
[{"id":1,"name":"宝马5系 2024款","price":688}]
```
只在需要推荐时输出此 JSON 块，其他时候不要输出。"""


def _call_ai(api_messages, *, max_tokens=800, temperature=0.7, timeout=30, context='AI'):
    api_key = current_app.config.get('AI_API_KEY', '')
    if not api_key:
        return None, err('未配置 AI_API_KEY，请先在 Client/.env 中配置后重启后端', 500)

    try:
        resp = requests.post(
            current_app.config['AI_API_URL'],
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json'
            },
            json={
                'model': current_app.config['AI_MODEL'],
                'messages': api_messages,
                'max_tokens': max_tokens,
                'temperature': temperature
            },
            timeout=timeout
        )
        result = _parse_ai_json_or_error(resp, context=context)

        if isinstance(result, dict) and result.get('_non_json'):
            detail = f"状态码 {result.get('status_code')}，内容前200字符：{(result.get('text') or '')[:200]}"
            print(f'[ai] non-json error: {detail}')
            return None, err(f'AI服务返回非JSON：{detail}')

        if resp.status_code >= 400:
            print(f'[ai] json error status={resp.status_code} body={str(result)[:300]}')
            return None, err(f'AI返回错误：状态码 {resp.status_code}，响应：{str(result)[:300]}')

        if not isinstance(result, dict) or 'choices' not in result or not result.get('choices'):
            print(f'[ai] unexpected json structure: {str(result)[:500]}')
            return None, err(f'AI响应结构异常：{str(result)[:300]}')

        ai_text = result['choices'][0]['message']['content']
        return ai_text, None

    except requests.Timeout:
        return None, err('AI响应超时，请稍后再试')
    except Exception as e:
        return None, err(f'AI服务异常：{str(e)}')


def ok(data=None, msg='success'):
    return jsonify({'code': 200, 'message': msg, 'data': data})

def err(msg, code=400):
    return jsonify({'code': code, 'message': msg}), code


@ai_bp.route('/chat', methods=['POST'])
@jwt_required()
def chat():
    user_id = int(get_jwt_identity())
    data = request.get_json()
    messages = data.get('messages', [])  # 完整历史消息
    user_input = data.get('message', '')

    if not user_input:
        return err('消息不能为空')

    # 获取用户职业信息，拼入 system prompt
    user = User.query.get(user_id)
    occupation = user.occupation if user else ''
    system = SYSTEM_PROMPT
    if occupation:
        system += f'\n\n当前用户职业：{occupation}，请在推荐时考虑其职业特点。'

    # 构建请求
    api_messages = [{'role': 'system', 'content': system}]
    # 携带最近10条历史
    # OpenAI 兼容规范里助手角色叫 assistant；前端用的是 ai，这里做映射
    role_map = {'ai': 'assistant', 'assistant': 'assistant', 'user': 'user', 'system': 'system'}
    for m in messages[-10:]:
        role = role_map.get(m.get('role'), m.get('role'))
        api_messages.append({'role': role, 'content': m.get('content', '')})
    api_messages.append({'role': 'user', 'content': user_input})

    ai_text, error_resp = _call_ai(api_messages, max_tokens=800, temperature=0.7, timeout=30, context='AI chat')
    if error_resp:
        return error_resp

    # 解析推荐车型
    rec_cars = []
    if '```recommend' in (ai_text or ''):
        import re, json
        match = re.search(r'```recommend\s*([\s\S]*?)\s*```', ai_text)
        if match:
            try:
                rec_cars = json.loads(match.group(1))
                ai_text = ai_text.replace(match.group(0), '').strip()
            except Exception:
                rec_cars = []

    return ok({'content': ai_text, 'recCars': rec_cars})


@ai_bp.route('/recommend', methods=['POST'])
@jwt_required()
def get_recommend():
    """基于用户职业和历史行为推荐车型"""
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    occupation = user.occupation if user else ''

    # 职业 → 推荐车型类别映射
    occ_map = {
        '工程师': [5, 1], '医生': [2, 4], '律师': [2, 4],
        '商人': [2, 4], '教师': [1, 3], '学生': [1, 5]
    }
    categories = occ_map.get(occupation, [1, 2, 3])

    cars = Car.query.filter(Car.category.in_(categories), Car.status == 1)\
        .order_by(Car.orders_count.desc()).limit(4).all()

    result = []
    for c in cars:
        d = c.to_dict()
        d['reason'] = _get_reason(c, occupation)
        result.append(d)

    return ok(result)


def _get_reason(car, occupation):
    reasons = {
        '工程师': '科技感强，适合工程师日常通勤',
        '医生': '宽敞舒适，商务接待首选',
        '律师': '高端大气，彰显专业形象',
        '商人': '行政级座驾，商务出行必备',
        '学生': '经济实惠，性价比超高',
        '教师': '安全可靠，家用出行好选择'
    }
    return reasons.get(occupation, f'综合评分 {car.rating}，租赁{car.orders_count}次')


@ai_bp.route('/recognize', methods=['POST'])
@jwt_required()
def recognize_car():
    """上传车辆图片，连同文字一起让多模态模型处理并回答。"""
    user_id = int(get_jwt_identity())
    f = request.files.get('image') or request.files.get('file')
    if not f or not f.filename:
        return err('请选择要识别的图片')
    ext = (f.filename.rsplit('.', 1)[-1] or '').lower()
    if ext not in ALLOWED_EXT:
        ext = 'jpg'

    prompt = (request.form.get('message') or '').strip()
    if not prompt:
        prompt = '请识别图片中的车辆车型（尽量输出具体型号），并给出大致参数与日租价格区间、产品定位。然后从平台可租车辆中推荐3辆最相似的车型，并用自然语言回答。'

    # 保存一份图片到静态目录（便于排查/必要时用公网 URL）
    root = current_app.root_path
    upload_dir = os.path.join(root, 'static', 'ai_uploads')
    os.makedirs(upload_dir, exist_ok=True)
    import time
    filename = f'{user_id}_{int(time.time())}.{ext}'
    filepath = os.path.join(upload_dir, filename)
    f.save(filepath)

    # 候选车型（给 VL，让它“在我们平台里”推荐相似车辆，输出可解析的 recommend JSON）
    candidates = Car.query.filter(Car.status == 1).order_by(Car.orders_count.desc()).limit(10).all()
    candidates_payload = [
        {
            'id': c.id,
            'name': c.name,
            'price': c.price,
            'category': c.category,
            'tags': c.tags
        }
        for c in candidates
    ]

    user = User.query.get(user_id)
    occupation = user.occupation if user else ''

    SYSTEM_PROMPT_VL = """你是“驭境出行”平台的AI智能助手，名叫小驭。
你能看懂用户上传的车辆图片，并结合平台车型信息给出推荐。

你的回答要求：
1. 先输出“识别结果”：尽量给出品牌+具体型号；若不确定，请明确说明不确定并给最可能候选（但仍要尽量具体）。
2. 再输出“大致参数与价格”：给出座位数/动力类型（燃油/新能源）/年款范围/排量或电池类型（若无法从图像确定，就给合理区间并说明是估计），以及日租价格区间（人民币/天）。
3. 再输出“产品定位”：例如豪华商务/经济家用/SUV/新能源智能等。
4. 最后从候选列表里推荐最相似的3辆，并给出自然语言解释。
5. 回复中不要使用 Markdown 标题/列表符号，不要出现 #、*、** 等格式符号。

只在回复末尾添加一次如下 JSON 块（不要额外输出其他代码块）：
```recommend
[{"id":1,"name":"宝马5系 2024款","price":688},{"id":2,"name":"特斯拉Model3","price":468}]
```

其中 recommend 的 id 必须来自候选列表。"""

    system = SYSTEM_PROMPT_VL
    if occupation:
        system += f'\n\n当前用户职业：{occupation}，推荐时请更贴合职业出行偏好。'

    # 图片转 data URL（与文字一起发给模型）
    mime_type = 'image/jpeg' if ext in ('jpg', 'jpeg') else 'image/png'
    with open(filepath, 'rb') as img_f:
        b64 = base64.b64encode(img_f.read()).decode('utf-8')
    data_url = f'data:{mime_type};base64,{b64}'
    image_url = data_url

    import json
    user_text = (
        f'{prompt}\n\n'
        f'候选车型列表（用于推荐，请从中选最相似的3辆，输出 recommend JSON 块）：\n'
        f'{json.dumps(candidates_payload, ensure_ascii=False)}'
    )

    # OpenAI 兼容的视觉消息：messages[].content 用数组，同时包含 text + image_url
    api_messages = [
        {'role': 'system', 'content': system},
        {
            'role': 'user',
            'content': [
                {'type': 'text', 'text': user_text + '\n\n[图片已附上，请根据图片识别车辆并完成推荐]'},
                {'type': 'image_url', 'image_url': {'url': image_url}}
            ]
        }
    ]

    ai_text, error_resp = _call_ai(api_messages, max_tokens=900, temperature=0.6, timeout=60, context='AI recognize via vision messages')
    if error_resp:
        return error_resp
    ai_text = ai_text or ''

    # 解析推荐车型 JSON 块
    rec_cars = []
    if '```recommend' in ai_text:
        import re, json
        match = re.search(r'```recommend\s*([\s\S]*?)\s*```', ai_text)
        if match:
            try:
                rec_cars = json.loads(match.group(1))
                ai_text = ai_text.replace(match.group(0), '').strip()
            except Exception:
                rec_cars = []

    if not rec_cars:
        rec_cars = [{'id': c.id, 'name': c.name, 'price': c.price} for c in candidates[:3]]

    return ok({'content': ai_text, 'recCars': rec_cars})