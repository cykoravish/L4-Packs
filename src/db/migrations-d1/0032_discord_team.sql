-- Private "L4Packs Team" Discord server (client, 22 Dec, plan §6-7). Wahi queue (discord_members) dono server sambhalti hai:
-- role / permission / ban badle toh ek hi run mein public + team dono theek. Settings alag key mein: settings 'discord-team'.

-- NULL = kabhi nahi tha, in = team server mein hai, away = tha par ab nahi (khud nikla ya hataya gaya)
ALTER TABLE discord_members ADD COLUMN team TEXT CHECK (team IN ('in', 'away'));
-- Team server pe hamare roles (role keys, JSON)
ALTER TABLE discord_members ADD COLUMN team_roles TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(team_roles) AND json_type(team_roles) = 'array');
-- Member ne website pe "Join the team server" dabaya (marzi). Agle login pe jodo, phir NULL
ALTER TABLE discord_members ADD COLUMN team_asked_at TEXT;
ALTER TABLE discord_members ADD COLUMN team_joined_at TEXT;
