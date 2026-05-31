"""
Маршруты для работы с категориями (REST API).
GET    /api/categories        — список категорий
POST   /api/categories        — создание категории
PUT    /api/categories/<id>   — переименование категории
DELETE /api/categories/<id>   — удаление категории
"""
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user

from backend.extensions import db
from backend.models.category import Category

categories_bp = Blueprint('categories', __name__, url_prefix='/api')


@categories_bp.route('/categories', methods=['GET'])
@login_required
def get_categories():
    """Получение всех категорий текущего пользователя."""
    cats = Category.query.filter_by(user_id=current_user.id)\
        .order_by(Category.name).all()
    return jsonify({'categories': [c.to_dict() for c in cats]}), 200


@categories_bp.route('/categories', methods=['POST'])
@login_required
def create_category():
    """Создание новой категории."""
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'Тело запроса должно быть в формате JSON'}), 400

    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({'error': 'Название категории обязательно'}), 400

    existing = Category.query.filter_by(name=name, user_id=current_user.id).first()
    if existing:
        return jsonify({'error': 'Категория с таким именем уже существует'}), 409

    cat = Category(name=name, user_id=current_user.id)
    db.session.add(cat)
    db.session.commit()
    return jsonify({'message': 'Категория создана', 'category': cat.to_dict()}), 201


@categories_bp.route('/categories/<int:cat_id>', methods=['PUT'])
@login_required
def update_category(cat_id):
    """Переименование категории."""
    cat = Category.query.filter_by(id=cat_id, user_id=current_user.id).first()
    if not cat:
        return jsonify({'error': 'Категория не найдена'}), 404

    data = request.get_json(silent=True)
    name = (data.get('name') or '').strip() if data else ''
    if not name:
        return jsonify({'error': 'Новое название обязательно'}), 400

    dup = Category.query.filter_by(name=name, user_id=current_user.id).first()
    if dup and dup.id != cat_id:
        return jsonify({'error': 'Категория с таким именем уже существует'}), 409

    cat.name = name
    db.session.commit()
    return jsonify({'message': 'Категория обновлена', 'category': cat.to_dict()}), 200


@categories_bp.route('/categories/<int:cat_id>', methods=['DELETE'])
@login_required
def delete_category(cat_id):
    """Удаление категории. Заметки категории не удаляются, у них
    обнуляется category_id."""
    cat = Category.query.filter_by(id=cat_id, user_id=current_user.id).first()
    if not cat:
        return jsonify({'error': 'Категория не найдена'}), 404

    # Убираем привязку заметок к удаляемой категории
    for note in cat.notes.all():
        note.category_id = None

    db.session.delete(cat)
    db.session.commit()
    return jsonify({'message': 'Категория удалена'}), 200
