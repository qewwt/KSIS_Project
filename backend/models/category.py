"""
Модель категории (для группировки заметок).
"""
from backend.extensions import db


class Category(db.Model):
    """Сущность 'Категория' — используется для группировки заметок."""
    __tablename__ = 'categories'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    # Уникальность: у одного пользователя не может быть двух категорий
    # с одинаковым именем
    __table_args__ = (
        db.UniqueConstraint('name', 'user_id', name='uq_category_name_user'),
    )

    notes = db.relationship('Note', backref='category', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name
        }

    def __repr__(self):
        return f'<Category {self.name}>'
