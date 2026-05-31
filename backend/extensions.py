"""
Расширения Flask (инициализируются отдельно от app, чтобы избежать
циклических импортов).
"""
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager

db = SQLAlchemy()
login_manager = LoginManager()
