# server/config.py
import os
from dotenv import load_dotenv

# 自动加载项目根目录下的 .env
_dotenv_path = os.path.join(os.path.dirname(__file__), '..', '.env')
load_dotenv(dotenv_path=_dotenv_path)

class Config:
    # 数据库：mysql+pymysql://用户名:密码@地址/库名
    SQLALCHEMY_DATABASE_URI = os.getenv(
        'DATABASE_URL',
        'mysql+pymysql://root:Wf134679%40@localhost:3306/car_rental'
    )
    #'mysql+pymysql://root:Wf134679%40@10.193.141.91:3306/car_rental'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'car-rental-secret-2026')

    # AI（阿里云百炼 / DashScope：OpenAI 兼容模式）
    # 说明：把百炼 API Key 配在项目根目录的 Client/.env 里：AI_API_KEY=你的key
    AI_API_KEY = os.getenv('AI_API_KEY', '')
    AI_API_URL = os.getenv('AI_API_URL', 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions')
    # 聊天与识图统一使用同一个多模态模型
    AI_MODEL = os.getenv('AI_MODEL', 'qwen3-vl-plus')