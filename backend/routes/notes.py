"""
Маршруты для работы с заметками (REST API).
GET    /api/notes             — список заметок (с поиском и фильтрацией)
GET    /api/notes/<id>        — одна заметка
POST   /api/notes             — создание заметки
PUT    /api/notes/<id>        — обновление заметки
DELETE /api/notes/<id>        — удаление заметки
"""
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user

from backend.extensions import db
from backend.models.note import Note
from backend.models.category import Category

notes_bp = Blueprint('notes', __name__, url_prefix='/api')


@notes_bp.route('/notes', methods=['GET'])
@login_required
def get_notes():
    """
    Получение списка заметок текущего пользователя.
    Query-параметры:
        q            — поиск по заголовку и тексту
        category_id  — фильтрация по категории
        group_by     — группировка ('category')
    """
    query = Note.query.filter_by(user_id=current_user.id)

    # Поиск по заголовку и тексту
    search = request.args.get('q', '').strip()
    if search:
        pattern = f'%{search}%'
        query = query.filter(
            db.or_(
                Note.title.ilike(pattern),
                Note.text.ilike(pattern)
            )
        )

    # Фильтрация по категории
    category_id = request.args.get('category_id', type=int)
    if category_id:
        query = query.filter_by(category_id=category_id)

    # Сортировка: новые сверху
    query = query.order_by(Note.updated_at.desc())
    notes = query.all()

    # Группировка по категориям (если запрошена)
    group_by = request.args.get('group_by', '').strip()
    if group_by == 'category':
        grouped = {}
        for note in notes:
            cat_name = note.category.name if note.category else 'Без категории'
            grouped.setdefault(cat_name, []).append(note.to_dict())
        return jsonify({'grouped': grouped}), 200

    return jsonify({'notes': [n.to_dict() for n in notes]}), 200


@notes_bp.route('/notes/<int:note_id>', methods=['GET'])
@login_required
def get_note(note_id):
    """Получение одной заметки по ID."""
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first()
    if not note:
        return jsonify({'error': 'Заметка не найдена'}), 404
    return jsonify({'note': note.to_dict()}), 200


@notes_bp.route('/notes', methods=['POST'])
@login_required
def create_note():
    """Создание новой заметки."""
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'Тело запроса должно быть в формате JSON'}), 400

    title = (data.get('title') or '').strip()
    text = (data.get('text') or '').strip()
    category_id = data.get('category_id')

    if not title:
        return jsonify({'error': 'Заголовок обязателен'}), 400

    # Проверка категории (если указана)
    if category_id:
        cat = Category.query.filter_by(id=category_id, user_id=current_user.id).first()
        if not cat:
            return jsonify({'error': 'Категория не найдена'}), 404

    note = Note(
        title=title,
        text=text,
        user_id=current_user.id,
        category_id=category_id
    )
    db.session.add(note)
    db.session.commit()
    return jsonify({'message': 'Заметка создана', 'note': note.to_dict()}), 201


@notes_bp.route('/notes/<int:note_id>', methods=['PUT'])
@login_required
def update_note(note_id):
    """Обновление существующей заметки."""
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first()
    if not note:
        return jsonify({'error': 'Заметка не найдена'}), 404

    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'Тело запроса должно быть в формате JSON'}), 400

    title = data.get('title')
    if title is not None:
        title = title.strip()
        if not title:
            return jsonify({'error': 'Заголовок не может быть пустым'}), 400
        note.title = title

    text = data.get('text')
    if text is not None:
        note.text = text  # HTML-контент, не strip'им

    category_id = data.get('category_id')
    if 'category_id' in data:
        if category_id:
            cat = Category.query.filter_by(id=category_id, user_id=current_user.id).first()
            if not cat:
                return jsonify({'error': 'Категория не найдена'}), 404
        note.category_id = category_id

    db.session.commit()
    return jsonify({'message': 'Заметка обновлена', 'note': note.to_dict()}), 200


@notes_bp.route('/notes/<int:note_id>', methods=['DELETE'])
@login_required
def delete_note(note_id):
    """Удаление заметки."""
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first()
    if not note:
        return jsonify({'error': 'Заметка не найдена'}), 404

    db.session.delete(note)
    db.session.commit()
    return jsonify({'message': 'Заметка удалена'}), 204
