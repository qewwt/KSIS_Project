"""
Модель заметки.
"""
from datetime import datetime, timezone
from backend.extensions import db


class Note(db.Model):
    """Сущность 'Заметка' в базе данных."""
    __tablename__ = 'notes'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    title = db.Column(db.String(200), nullable=False)
    text = db.Column(db.Text, nullable=False, default='')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))

    # Внешние ключи
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    category_id = db.Column(db.Integer, db.ForeignKey('categories.id'), nullable=True)

    def to_dict(self):
        """Сериализация заметки в словарь (для JSON-ответа)."""
        return {
            'id': self.id,
            'title': self.title,
            'text': self.text,
            'created_at': self.created_at.strftime('%d.%m.%Y %H:%M'),
            'updated_at': self.updated_at.strftime('%d.%m.%Y %H:%M'),
            'category_id': self.category_id,
            'category_name': self.category.name if self.category else None
        }

    def __repr__(self):
        return f'<Note {self.title[:30]}>'
