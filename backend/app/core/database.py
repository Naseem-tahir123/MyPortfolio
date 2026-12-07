from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings

#  1. Create the database engine
# pool_pre_ping checks each pooled connection before use, so connections that
# Neon has closed while idle are replaced instead of failing the request.
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)

# 2. Create a session factory
# autocommit = False: We will manually decide when to commit changes to the database.
# autoflush = False: SQLAlchemy will not automatically flush pending changes to the database.
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# 3. Create the base class
# DeclaritiveBase is the recommended approach for defining models in SQLAlchemy 2.0.
class Base(DeclarativeBase):
    pass