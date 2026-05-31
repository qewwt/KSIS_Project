"""
Модель пользователя.
"""
from flask_login import UserMixin
from backend.extensions import db


class User(UserMixin, db.Model):
    """Сущность 'Пользователь' в базе данных."""
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)

    # Связь: один пользователь — много заметок
    notes = db.relationship('Note', backref='owner', lazy='dynamic',
                            cascade='all, delete-orphan')
    # Связь: один пользователь — много категорий
    categories = db.relationship('Category', backref='owner', lazy='dynamic',
                                 cascade='all, delete-orphan')

    def __repr__(self):
        return f'<User {self.username}>'
