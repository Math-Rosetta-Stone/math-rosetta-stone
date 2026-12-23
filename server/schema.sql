CREATE SCHEMA IF NOT EXISTS rosetta;

-- Workbook IDs are stable. Different fields can legitimately share a word.
CREATE TABLE IF NOT EXISTS rosetta.terms (
  id integer PRIMARY KEY CHECK (id > 0),
  topic text NOT NULL CHECK (btrim(topic) <> ''),
  level integer NOT NULL CHECK (level > 0),
  word text NOT NULL CHECK (btrim(word) <> ''),
  definition text NOT NULL CHECK (btrim(definition) NOT IN ('', '0')),
  example text,
  image text CHECK (image LIKE '/terms/%'),
  thumbnail text CHECK (thumbnail LIKE '/terms/%'),
  courses text[] NOT NULL DEFAULT '{}',
  translations jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(translations) = 'object')
);

CREATE TABLE IF NOT EXISTS rosetta.rounds (
  learner uuid NOT NULL,
  id uuid NOT NULL,
  game text NOT NULL CHECK (game IN ('mcq', 'matching', 'fib', 'logo', 'listen', 'hangman')),
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learner, id)
);

CREATE TABLE IF NOT EXISTS rosetta.answers (
  learner uuid NOT NULL,
  round_id uuid NOT NULL,
  term_id integer NOT NULL REFERENCES rosetta.terms(id),
  correct boolean NOT NULL,
  PRIMARY KEY (learner, round_id, term_id),
  FOREIGN KEY (learner, round_id) REFERENCES rosetta.rounds(learner, id) ON DELETE CASCADE
);

-- Accounts reuse the guest learner ID they signed up from, so guest progress carries over.
CREATE TABLE IF NOT EXISTS rosetta.users (
  id uuid PRIMARY KEY,
  username text NOT NULL CHECK (username ~ '^[A-Za-z0-9_.-]{3,32}$'),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON rosetta.users (lower(username));

-- Only a SHA-256 of each session token is stored.
CREATE TABLE IF NOT EXISTS rosetta.sessions (
  token_hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES rosetta.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
