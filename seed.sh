#!/bin/bash

# ─────────────────────────────────────────────
# Steamless DB Seed Script
# Requires: Docker container steamless-sqlserver-dev running
# ─────────────────────────────────────────────

CONTAINER="steamless-sqlserver-dev"
SA_PASSWORD="${PASSWORD:-GDfiKGw9Fupi8X9}"
SQLCMD="/opt/mssql-tools18/bin/sqlcmd"
CONN="-S localhost -U sa -P \"$SA_PASSWORD\" -C"

run_sql() {
  docker exec "$CONTAINER" bash -c "$SQLCMD $CONN -Q \"$1\""
}

run_sql_db() {
  docker exec "$CONTAINER" bash -c "$SQLCMD $CONN -d Steamless -Q \"$1\""
}

echo "⏳ Waiting for SQL Server to be healthy..."
until docker exec "$CONTAINER" bash -c "$SQLCMD $CONN -Q 'SELECT 1' > /dev/null 2>&1"; do
  sleep 2
done
echo "✅ SQL Server is ready."

# ── Create Database ───────────────────────────
echo "📦 Creating database..."
run_sql "IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'Steamless') CREATE DATABASE Steamless;"

# ── Create Tables ─────────────────────────────
echo "🏗️  Creating tables..."

run_sql_db "
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='User' AND xtype='U')
CREATE TABLE [User] (
  id             INT IDENTITY(1,1) PRIMARY KEY,
  username       NVARCHAR(255) NOT NULL UNIQUE,
  steamId        NVARCHAR(255),
  profilePicture NVARCHAR(255),
  bio            NVARCHAR(MAX)
);"

run_sql_db "
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Game' AND xtype='U')
CREATE TABLE [Game] (
  id          INT PRIMARY KEY,
  name        NVARCHAR(255) NOT NULL,
  releaseDate DATETIME NOT NULL,
  price       DECIMAL(10,2) NOT NULL,
  description NVARCHAR(MAX),
  developers  NVARCHAR(255) NOT NULL,
  publisher   NVARCHAR(255) NOT NULL,
  categories  NVARCHAR(255) NOT NULL,
  genres      NVARCHAR(255) NOT NULL,
  linux       BIT NOT NULL
);"

run_sql_db "
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CommentGame' AND xtype='U')
CREATE TABLE [CommentGame] (
  id        INT IDENTITY(1,1) PRIMARY KEY,
  comment   NVARCHAR(MAX) NOT NULL,
  GameId    INT NOT NULL,
  UserId    INT NOT NULL,
  createdAt DATETIME DEFAULT GETDATE(),
  FOREIGN KEY (GameId) REFERENCES [Game](id),
  FOREIGN KEY (UserId) REFERENCES [User](id)
);"

run_sql_db "
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ReviewGame' AND xtype='U')
CREATE TABLE [ReviewGame] (
  id        INT IDENTITY(1,1) PRIMARY KEY,
  review    BIT NOT NULL,
  GameId    INT NOT NULL,
  UserId    INT NOT NULL,
  createdAt DATETIME DEFAULT GETDATE(),
  FOREIGN KEY (GameId) REFERENCES [Game](id),
  FOREIGN KEY (UserId) REFERENCES [User](id)
);"

run_sql_db "
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Reaction' AND xtype='U')
CREATE TABLE [Reaction] (
  id             INT IDENTITY(1,1) PRIMARY KEY,
  emoji          NVARCHAR(255) NOT NULL,
  UserId         INT NOT NULL,
  CommentId      INT,
  GameId         INT,
  ProfileUserId  INT,
  createdAt      DATETIME DEFAULT GETDATE(),
  FOREIGN KEY (UserId) REFERENCES [User](id),
  FOREIGN KEY (CommentId) REFERENCES [CommentGame](id) ON DELETE CASCADE,
  FOREIGN KEY (GameId) REFERENCES [Game](id),
  FOREIGN KEY (ProfileUserId) REFERENCES [User](id),
);"

run_sql_db "
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CurrencyRate' AND xtype='U')
CREATE TABLE [CurrencyRate] (
  id        INT IDENTITY(1,1) PRIMARY KEY,
  code      NVARCHAR(10) NOT NULL UNIQUE,
  rateToUsd FLOAT NOT NULL,
  updatedAt DATETIME DEFAULT GETDATE()
);"

# ── Seed Users ────────────────────────────────
echo "👤 Seeding users..."
run_sql_db "
IF NOT EXISTS (SELECT 1 FROM [User])
INSERT INTO [User] (username, steamId, profilePicture, bio) VALUES
  ('alice', '76561198000000001', 'https://i.pravatar.cc/150?u=alice', 'Indie game lover and speedrunner.'),
  ('bob',   '76561198000000002', 'https://i.pravatar.cc/150?u=bob',   'I live for open-world RPGs.'),
  ('carol', '76561198000000003', NULL,                                 'Casual gamer, big fan of puzzles.'),
  ('dave',  '76561198000000004', 'https://i.pravatar.cc/150?u=dave',  NULL),
  ('eve',   '76561198000000005', 'https://i.pravatar.cc/150?u=eve',   'Competitive FPS player.');"

# ── Seed Games ────────────────────────────────
echo "🎮 Seeding games..."
run_sql_db "
IF NOT EXISTS (SELECT 1 FROM [Game])
INSERT INTO [Game] (id, name, releaseDate, price, description, developers, publisher, categories, genres, linux) VALUES
  (620,     'Portal 2',              '2011-04-19', 9.99,  'A mind-bending puzzle platformer.',              'Valve',              'Valve',              'Single-player,Co-op', 'Puzzle',             1),
  (413150,  'Stardew Valley',        '2016-02-26', 14.99, 'A relaxing farming and life RPG.',               'ConcernedApe',       'ConcernedApe',       'Single-player',       'RPG,Simulation',     1),
  (367520,  'Hollow Knight',         '2017-02-24', 14.99, 'A challenging 2D action-adventure.',             'Team Cherry',        'Team Cherry',        'Single-player',       'Action,Adventure',   1),
  (730,     'Counter-Strike 2',      '2023-09-27', 0.00,  'The worlds most popular tactical FPS.',          'Valve',              'Valve',              'Multiplayer',         'FPS,Action',         1),
  (1145360, 'Hades',                 '2020-09-17', 24.99, 'A rogue-like dungeon crawler from Supergiant.',  'Supergiant Games',   'Supergiant Games',   'Single-player',       'Action,Roguelike',   1),
  (1091500, 'Cyberpunk 2077',        '2020-12-10', 59.99, 'An open-world action RPG set in Night City.',   'CD Projekt Red',     'CD Projekt Red',     'Single-player',       'RPG,Action',         0),
  (105600,  'Terraria',              '2011-05-16', 9.99,  'A 2D sandbox survival adventure.',               'Re-Logic',           'Re-Logic',           'Single-player,Co-op', 'Adventure,Sandbox',  1),
  (945360,  'Among Us',              '2018-11-16', 4.99,  'A social deduction game set in space.',          'Innersloth',         'Innersloth',         'Multiplayer',         'Strategy,Casual',    1),
  (1245620, 'Elden Ring',            '2022-02-25', 59.99, 'An open-world souls-like RPG by FromSoftware.',  'FromSoftware',       'Bandai Namco',       'Single-player,Co-op', 'Action,RPG',         0),
  (292030,  'The Witcher 3',         '2015-05-19', 39.99, 'An epic open-world RPG with rich storytelling.', 'CD Projekt Red',     'CD Projekt Red',     'Single-player',       'RPG,Adventure',      1),
  (570,     'Dota 2',                '2013-07-09', 0.00,  'A deep and complex multiplayer online battle.',  'Valve',              'Valve',              'Multiplayer',         'Strategy,MOBA',      1),
  (252490,  'Rust',                  '2018-02-08', 39.99, 'A brutal multiplayer survival game.',            'Facepunch Studios',  'Facepunch Studios',  'Multiplayer',         'Survival,Action',    1),
  (548430,  'Deep Rock Galactic',    '2020-05-13', 29.99, 'Co-op FPS featuring space dwarves mining caves.','Ghost Ship Games',   'Coffee Stain',       'Single-player,Co-op', 'FPS,Co-op',          1),
  (526870,  'Satisfactory',          '2024-09-10', 35.99, 'A first-person factory building game.',          'Coffee Stain Studios','Coffee Stain',      'Single-player,Co-op', 'Strategy,Simulation',1),
  (252950,  'Rocket League',         '2015-07-07', 19.99, 'Soccer meets vehicular mayhem.',                 'Psyonix',            'Psyonix',            'Multiplayer',         'Sports,Action',      1),
  (1086940, 'Baldur''s Gate 3',      '2023-08-03', 59.99, 'A legendary RPG based on D&D 5e.',               'Larian Studios',     'Larian Studios',     'Single-player,Co-op', 'RPG,Adventure',      1),
  (550,     'Left 4 Dead 2',         '2009-11-17', 9.99,  'A co-op zombie shooter with endless replayability.','Valve',           'Valve',              'Single-player,Co-op', 'Action,Horror',      1),
  (440,     'Team Fortress 2',       '2007-10-10', 0.00,  'A team-based multiplayer FPS hero shooter.',     'Valve',              'Valve',              'Multiplayer',         'FPS,Action',         1),
  (381210,  'Dead by Daylight',      '2016-06-14', 19.99, 'An asymmetric multiplayer survival horror game.','Behaviour Interactive','Behaviour Interactive','Multiplayer',     'Horror,Survival',    1),
  (230410,  'Warframe',              '2013-03-25', 0.00,  'A free-to-play co-op action game in space.',     'Digital Extremes',   'Digital Extremes',   'Single-player,Co-op', 'Action,RPG',         1);"

# ── Seed Comments ─────────────────────────────
echo "💬 Seeding comments..."
run_sql_db "
IF NOT EXISTS (SELECT 1 FROM [CommentGame])
INSERT INTO [CommentGame] (comment, GameId, UserId) VALUES
  ('One of the best puzzle games ever made!',                  620,     1),
  ('Co-op mode with a friend is an absolute blast.',           620,     2),
  ('This game ruined other games for me — too good.',          413150,  3),
  ('200+ hours and I still find new things to do.',            413150,  1),
  ('The boss fights are brutally satisfying.',                 367520,  5),
  ('Hard but fair. Loved every minute of it.',                 367520,  4),
  ('The most polished competitive FPS out there.',             730,     5),
  ('Nothing beats a clutch round with friends.',               730,     2),
  ('The voice acting and music are absolutely incredible.',    1145360, 1),
  ('Cannot stop doing one more run. Send help.',               1145360, 3),
  ('Night City is breathtaking after all the patches.',        1091500, 2),
  ('A completely different game from launch — redeemed.',      1091500, 4),
  ('Endless content, years later and I am still playing.',     105600,  3),
  ('Best ten dollars I have ever spent on a game.',            105600,  1),
  ('Perfect game for causing chaos with your friends.',        945360,  4),
  ('Always sus. Always.',                                      945360,  5),
  ('The open world and lore are absolutely breathtaking.',     1245620, 1),
  ('Malenia took me 47 tries. Worth every second.',            1245620, 3),
  ('The best RPG story I have ever experienced.',              292030,  2),
  ('Geralt is one of gaming''s greatest characters.',          292030,  4),
  ('Still learning after 2000 hours. Deep as an ocean.',       570,     5),
  ('The learning curve is steep but the highs are amazing.',   570,     2),
  ('Lost my base in 10 minutes. Loved it. Starting over.',     252490,  3),
  ('Nothing creates friendships and enemies like Rust.',       252490,  1),
  ('Rock and Stone! Best co-op game in years.',                548430,  4),
  ('The atmosphere and teamwork are unlike anything else.',    548430,  5),
  ('My factory is a beautiful mess. 150 hours in.',            526870,  1),
  ('One more conveyor belt. Just one more.',                   526870,  3),
  ('Easiest game to pick up, hardest game to master.',         252950,  2),
  ('Rocket League is basically digital heroin.',               252950,  4),
  ('Act 3 alone justifies the price of the whole game.',       1086940, 1),
  ('I did not sleep for three days after buying this.',        1086940, 5),
  ('Still holds up perfectly after all these years.',          550,     2),
  ('The witch is the worst thing that ever happened to me.',   550,     3),
  ('A classic that never gets old. Free and fantastic.',       440,     4),
  ('The Spy disguise mechanic is pure genius.',                440,     1),
  ('Heart pounding every single match. Terrifying and fun.',   381210,  3),
  ('Playing killer is oddly satisfying.',                      381210,  2),
  ('The movement system is unlike anything else out there.',   230410,  5),
  ('Free to play and genuinely generous. Rare these days.',    230410,  4);"

# ── Seed Reviews ──────────────────────────────
echo "⭐ Seeding reviews..."
run_sql_db "
IF NOT EXISTS (SELECT 1 FROM [ReviewGame])
INSERT INTO [ReviewGame] (review, GameId, UserId) VALUES
  (1, 620,     1),
  (1, 620,     2),
  (1, 413150,  3),
  (1, 413150,  1),
  (1, 367520,  5),
  (0, 367520,  4),
  (1, 730,     5),
  (1, 730,     2),
  (1, 1145360, 1),
  (1, 1145360, 3),
  (1, 1091500, 2),
  (0, 1091500, 4),
  (1, 105600,  3),
  (1, 105600,  1),
  (1, 945360,  4),
  (0, 945360,  5),
  (1, 1245620, 1),
  (1, 1245620, 3),
  (1, 292030,  2),
  (1, 292030,  4),
  (1, 570,     5),
  (1, 570,     2),
  (0, 252490,  3),
  (1, 252490,  1),
  (1, 548430,  4),
  (1, 548430,  5),
  (1, 526870,  1),
  (1, 526870,  3),
  (1, 252950,  2),
  (1, 252950,  4),
  (1, 1086940, 1),
  (1, 1086940, 5),
  (1, 550,     2),
  (1, 550,     3),
  (1, 440,     4),
  (1, 440,     1),
  (1, 381210,  3),
  (0, 381210,  2),
  (1, 230410,  5),
  (1, 230410,  4);"

# ── Seed Reactions ────────────────────────────
echo "👍 Seeding reactions..."
run_sql_db "
IF NOT EXISTS (SELECT 1 FROM [Reaction])
INSERT INTO [Reaction] (emoji, UserId, CommentId, GameId, ProfileUserId) VALUES
  -- Comment reactions
  ('thumbsUp', 1, 1, NULL, NULL),
  ('heart', 2, 1, NULL, NULL),
  ('fire', 3, 1, NULL, NULL),
  ('thumbsUp', 4, 2, NULL, NULL),
  ('heart', 5, 2, NULL, NULL),
  ('laugh', 1, 3, NULL, NULL),
  ('fire', 2, 3, NULL, NULL),
  ('sad', 3, 4, NULL, NULL),
  ('thumbsUp', 4, 5, NULL, NULL),
  ('heart', 5, 6, NULL, NULL),
  ('fire', 1, 7, NULL, NULL),
  ('laugh', 2, 8, NULL, NULL),
  ('thumbsUp', 3, 9, NULL, NULL),
  ('heart', 4, 10, NULL, NULL),
  ('fire', 5, 11, NULL, NULL),
  ('laugh', 1, 12, NULL, NULL),
  ('sad', 2, 13, NULL, NULL),
  ('thumbsUp', 3, 14, NULL, NULL),
  ('heart', 4, 15, NULL, NULL),
  ('fire', 5, 16, NULL, NULL),
  
  -- Game reactions
  ('thumbsUp', 1, NULL, 620, NULL),
  ('heart', 2, NULL, 620, NULL),
  ('fire', 3, NULL, 620, NULL),
  ('laugh', 4, NULL, 620, NULL),
  ('thumbsUp', 5, NULL, 413150, NULL),
  ('heart', 1, NULL, 413150, NULL),
  ('fire', 2, NULL, 413150, NULL),
  ('sad', 3, NULL, 367520, NULL),
  ('thumbsUp', 4, NULL, 367520, NULL),
  ('heart', 5, NULL, 730, NULL),
  ('fire', 1, NULL, 730, NULL),
  ('laugh', 2, NULL, 1145360, NULL),
  ('thumbsUp', 3, NULL, 1145360, NULL),
  ('heart', 4, NULL, 1091500, NULL),
  ('fire', 5, NULL, 1091500, NULL),
  ('thumbsUp', 1, NULL, 105600, NULL),
  ('laugh', 2, NULL, 105600, NULL),
  ('heart', 3, NULL, 945360, NULL),
  ('fire', 4, NULL, 945360, NULL),
  ('thumbsUp', 5, NULL, 1245620, NULL),
  
  -- Profile reactions
  ('heart', 2, NULL, NULL, 1),
  ('fire', 3, NULL, NULL, 1),
  ('laugh', 4, NULL, NULL, 1),
  ('thumbsUp', 5, NULL, NULL, 2),
  ('heart', 1, NULL, NULL, 2),
  ('fire', 2, NULL, NULL, 3),
  ('laugh', 3, NULL, NULL, 4),
  ('heart', 4, NULL, NULL, 4),
  ('fire', 5, NULL, NULL, 5);"
# ── Seed Currency Rates ───────────────────────
echo "💱 Seeding currency rates..."
run_sql_db "
IF NOT EXISTS (SELECT 1 FROM [CurrencyRate])
INSERT INTO [CurrencyRate] (code, rateToUsd) VALUES
  ('USD', 1.00),
  ('EUR', 0.92),
  ('GBP', 0.79),
  ('CAD', 1.36),
  ('AUD', 1.53),
  ('JPY', 149.50),
  ('CHF', 0.88),
  ('CNY', 7.24),
  ('INR', 83.12),
  ('MXN', 17.05),
  ('BRL', 4.97),
  ('ZAR', 18.45);"
echo ""
echo "🎉 Seed complete! Database 'Steamless' is ready."
echo ""
echo "Quick check:"
docker exec "$CONTAINER" bash -c "$SQLCMD $CONN -d Steamless -Q \
  'SELECT (SELECT COUNT(*) FROM [User]) AS Users, \
          (SELECT COUNT(*) FROM [Game]) AS Games, \
          (SELECT COUNT(*) FROM [CommentGame]) AS Comments, \
          (SELECT COUNT(*) FROM [ReviewGame]) AS Reviews, \
          (SELECT COUNT(*) FROM [Reaction]) AS Reactions, \
          (SELECT COUNT(*) FROM [CurrencyRate]) AS CurrencyRates'"