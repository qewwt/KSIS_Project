"""
Маршруты аутентификации (REST API).
POST /api/register  — регистрация
POST /api/login     — вход
POST /api/logout    — выход
GET  /api/me        — текущий пользователь
"""
from flask import Blueprint, request, jsonify
from flask_login import login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash

from backend.extensions import db
from backend.models.user import User

auth_bp = Blueprint('auth', __name__, url_prefix='/api')


@auth_bp.route('/register', methods=['POST'])
def register():
    """Регистрация нового пользователя."""
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'Тело запроса должно быть в формате JSON'}), 400

    username = (data.get('username') or '').strip()
    password = data.get('password') or ''

    # Валидация
    if not username or not password:
        return jsonify({'error': 'Логин и пароль обязательны'}), 400
    if len(username) < 3:
        return jsonify({'error': 'Логин должен содержать минимум 3 символа'}), 400
    if len(password) < 4:
        return jsonify({'error': 'Пароль должен содержать минимум 4 символа'}), 400

    # Проверка уникальности
    if User.query.filter_by(username=username).first():
        return jsonify({'error': 'Пользователь с таким логином уже существует'}), 409

    user = User(
        username=username,
        password_hash=generate_password_hash(password)
    )
    db.session.add(user)
    db.session.commit()

    login_user(user)
    return jsonify({'message': 'Регистрация успешна', 'user': username}), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    """Аутентификация пользователя."""
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'Тело запроса должно быть в формате JSON'}), 400

    username = (data.get('username') or '').strip()
    password = data.get('password') or ''

    user = User.query.filter_by(username=username).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({'error': 'Неверный логин или пароль'}), 401

    login_user(user)
    return jsonify({'message': 'Вход выполнен', 'user': username}), 200


@auth_bp.route('/logout', methods=['POST'])
@login_required
def logout():
    """Выход пользователя (завершение сессии)."""
    logout_user()
    return jsonify({'message': 'Вы вышли из системы'}), 200


@auth_bp.route('/me', methods=['GET'])
@login_required
def me():
    """Получение информации о текущем пользователе."""
    return jsonify({'user': current_user.username}), 200
