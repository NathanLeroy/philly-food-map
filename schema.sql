CREATE TABLE IF NOT EXISTS food_places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    restaurant TEXT NOT NULL,
    meal TEXT NOT NULL,
    vendor TEXT NOT NULL,

    price REAL NOT NULL
        CHECK (price >= 0 AND price <= 1000),

    comment TEXT DEFAULT '',

    halal INTEGER NOT NULL DEFAULT 0,
    vegetarian INTEGER NOT NULL DEFAULT 0,
    vegan INTEGER NOT NULL DEFAULT 0,

    lat REAL NOT NULL
        CHECK (lat BETWEEN -90 AND 90),

    lng REAL NOT NULL
        CHECK (lng BETWEEN -180 AND 180),

    date TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_food_price
ON food_places(price);