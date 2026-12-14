"""Seed data matching src/lib/seed.ts for local development and testing."""

from app.core.security import hash_password
from app.core.utils import days_ago_iso, slugify
from app.schemas import Category, Slang, SlangStatus, UserInDB

_SEED_USERS_RAW: list[tuple[str, str, str, str, int]] = [
    ("u-admin", "archivist", "admin@genarchives.test", "admin", 120),
    ("u-kyla", "kyla.exe", "kyla@genarchives.test", "user", 90),
    ("u-migs", "migs_codes", "migs@genarchives.test", "user", 80),
    ("u-aly", "aly.vibes", "aly@genarchives.test", "user", 60),
    ("u-jb", "jbthegoat", "jb@genarchives.test", "user", 45),
    ("u-nina", "nina.nocap", "nina@genarchives.test", "user", 30),
    ("u-carl", "carlito", "carl@genarchives.test", "user", 21),
    ("u-bea", "bea_lowkey", "bea@genarchives.test", "user", 14),
    ("u-ren", "ren.ph", "ren@genarchives.test", "user", 7),
    ("u-zed", "zed_cooked", "zed@genarchives.test", "user", 3),
    ("u-tin", "tin.dev", "tin@genarchives.test", "user", 10),
]

SlangRow = tuple[str, str, str, str, Category, str, int, int]

_APPROVED: list[SlangRow] = [
    ("Rizz", "Short for charisma. The ability to charm or attract someone with your style and personality.", "Bro walked in and had the whole room smiling. Unspoken rizz.", "Popularized by streamer Kai Cenat around 2021–2022; Oxford's 2023 Word of the Year.", "Compliments", "u-kyla", 4820, 100),
    ("No Cap", "No lie. Used to stress that you're being honest.", "That exam was the hardest of my life, no cap.", "From 'cap' meaning lie, which grew out of Black American English and hip-hop.", "Vibes", "u-migs", 4210, 98),
    ("Bet", "Okay, sure, deal. Also used to confirm a plan or accept a challenge.", '"Meet at 7?" "Bet."', "Rooted in AAVE, a short form of 'you can bet on it'.", "Vibes", "u-kyla", 3980, 95),
    ("Slay", "To do something exceptionally well, especially with confidence or style.", "She walked in with that fit and absolutely slayed.", "Originated in ballroom and drag culture before going mainstream.", "Compliments", "u-aly", 3650, 92),
    ("Delulu", "Short for delusional. Playfully believing in an unlikely outcome, usually in romance.", "I'm delulu but I think he's gonna text me back today.", "K-pop fandom slang; went viral on TikTok.", "Relationships", "u-aly", 3420, 90),
    ("Sus", "Short for suspicious. Acting shady or untrustworthy.", "Why is he suddenly being nice? That's sus.", "Boosted by the game Among Us in 2020.", "Gaming", "u-migs", 3300, 88),
    ("Bussin", "Extremely good, usually about food.", "Tita's sinigang is bussin fr.", "AAVE; spread through TikTok food videos.", "Compliments", "u-jb", 2870, 85),
    ("Mid", "Average or underwhelming. Not good, not bad, just meh.", "The movie everyone hyped was honestly mid.", "Internet slang that exploded in 2022.", "Internet", "u-nina", 2760, 80),
    ("Cooked", "In big trouble, or doomed. Also used when someone is out of luck.", "I haven't started the thesis and it's due Friday. I'm cooked.", "Gaming and streaming communities; widespread by 2023.", "Internet", "u-zed", 2540, 18),
    ("Aura", "The overall vibe or presence a person gives off. You can gain or lose aura points.", "Tripped in front of everyone, minus 1000 aura.", "Internet meme culture; 'aura points' trend of 2023–2024.", "Vibes", "u-carl", 2480, 70),
    ("Ate", "Did an amazing job. Often paired with 'and left no crumbs'.", "That performance? She ate and left no crumbs.", "Ballroom and drag culture slang.", "Compliments", "u-aly", 2210, 66),
    ("Lowkey", "Somewhat, quietly, or secretly.", "I lowkey want to skip the party and sleep.", "Evolved from AAVE; opposite is 'highkey'.", "Vibes", "u-bea", 2130, 60),
    ("Highkey", "Very much; openly or without hiding it.", "I highkey love this song.", "Counterpart of 'lowkey'.", "Vibes", "u-bea", 1760, 58),
    ("Ick", "A sudden feeling of disgust toward someone you were attracted to, caused by a small thing.", "He chewed with his mouth open and I got the ick.", "Popularized by reality shows and TikTok around 2020.", "Relationships", "u-nina", 2390, 55),
    ("Touch Grass", "A nudge to go outside and get off the internet.", "You've been arguing online for six hours. Go touch grass.", "Gaming and online communities.", "Internet", "u-carl", 2040, 52),
    ("Main Character Energy", "Acting like the star of your own story: confident and unapologetic.", "Walking to class with headphones on, main character energy.", "TikTok trend starting 2020.", "Vibes", "u-kyla", 2280, 50),
    ("It's Giving", "Describes something that gives off a specific vibe or feeling.", "That outfit? It's giving old money.", "Ballroom culture; mainstream on Twitter and TikTok around 2021.", "Vibes", "u-aly", 1960, 48),
    ("Goated", "Greatest of all time. Used to praise someone or something.", "Messi is goated, no debate.", "Acronym GOAT turned into a verb or adjective.", "Compliments", "u-jb", 2590, 46),
    ("Based", "Being yourself and confident in your opinions, regardless of what others think.", "He said it to their face. Based.", "Started on 4chan and Twitter; meaning shifted over time.", "Internet", "u-zed", 1500, 15),
    ("Glow Up", "A major positive transformation in looks, confidence, or life.", "She came back from summer with a total glow up.", "Popularized through makeover videos on YouTube.", "Compliments", "u-nina", 1850, 44),
    ("Rent Free", "When something lives in your head constantly without you wanting it to.", "That song has lived in my head rent free all week.", "Twitter and TikTok phrase, 'living rent free in my head'.", "Internet", "u-carl", 1420, 40),
    ("Brainrot", "Low-quality, overly repetitive online content that rots your attention span, or the state of being consumed by it.", "I've watched 200 shorts today, brainrot is real.", "Chosen as Oxford Word of the Year 2024.", "Internet", "u-zed", 3150, 30),
    ("NPC", "Someone acting like a background character, repeating the same lines or behaviors.", "He says the exact same thing every morning. Total NPC.", "From video game 'non-player character'.", "Gaming", "u-migs", 1380, 38),
    ("Locked In", "Fully focused and determined on a task.", "Finals week, I'm locked in.", "Sports and gaming slang that spread widely in 2024.", "Vibes", "u-ren", 1670, 22),
    ("Chronically Online", "Someone who spends so much time on the internet that they lose touch with real life.", "Referencing a meme at the family dinner? Chronically online.", "Twitter slang.", "Internet", "u-bea", 1290, 35),
    ("Understood the Assignment", "Did exactly what was needed, and did it perfectly.", "The cake design was on theme. She understood the assignment.", "Social media praise phrase, 2020s.", "Compliments", "u-kyla", 1120, 33),
    ("Charot", "Just kidding. A playful way to take back something you said.", "I'm single now. Charot!", "Filipino gay lingo (Swardspeak) that went mainstream.", "Pinoy", "u-ren", 2910, 62),
    ("Lodi", "Idol, spelled backwards. Used to praise someone you admire.", "You're so good, lodi!", "Filipino slang from reversing syllables ('idol').", "Pinoy", "u-jb", 2660, 61),
    ("Petmalu", "Awesome or impressive. Comes from 'malupit', spelled in syllable-reverse.", "Your edit is petmalu, boss!", "Filipino syllable-reversal slang that peaked around 2016.", "Pinoy", "u-carl", 1980, 59),
    ("Sana All", "Wishing you also had what someone else has.", "Bes got a new phone? Sana all.", "Filipino social media phrase that went viral around 2020.", "Pinoy", "u-bea", 3480, 56),
    ("Werpa", "Power, spelled in syllable-reverse. Used to hype someone up.", "Your werpa today is unreal!", "Filipino syllable-reversal slang.", "Pinoy", "u-zed", 940, 12),
    ("Sigma", "A self-reliant, independent person who doesn't follow the crowd.", "He studies alone and ignores the drama. Sigma behavior.", "Spun out of 'sigma male' internet memes, now mostly used ironically.", "Internet", "u-tin", 1210, 26),
    ("Yeet", "To throw something with force, or an exclamation of excitement.", "I yeeted my bag onto the couch and fell asleep.", "Started in dance and meme culture around 2014; spread widely on Vine.", "Internet", "u-tin", 1090, 24),
    ("Hugot", "Words drawn from deep emotions, usually about love or heartbreak.", "Ate is posting hugot lines in her caption again.", "Filipino pop culture; 'hugot lines' craze after 2014.", "Pinoy", "u-nina", 1750, 54),
]

_PENDING: list[SlangRow] = [
    ("Fanum Tax", "Playfully taking a bite or share of a friend's food.", "Gonna need to fanum tax your fries.", "Named after streamer Fanum; spread through his friend group's streams.", "Internet", "u-kyla", 0, 1),
    ("Pookie", "A term of endearment for someone you care about.", "Good morning pookie!", "Social media pet name, 2023.", "Relationships", "u-ren", 0, 0),
    ("Mewing", "Pressing your tongue to the roof of your mouth to supposedly sharpen your jawline; also used jokingly.", "He's been mewing since morning for the group photo.", "Popularized by TikTok trends in 2023.", "Internet", "u-zed", 0, 2),
]

_REJECTED: list[SlangRow] = [
    ("Banana Tuesday", "When everything goes wrong on a Tuesday.", "Banana Tuesday again, my laptop died.", "Made up by me and my friends.", "Other", "u-bea", 0, 5),
]


def _to_slang(row: SlangRow, index: int, status: SlangStatus) -> Slang:
    word, meaning, example, origin, category, author_id, views, age_days = row
    created_at = days_ago_iso(age_days, 9 + (index % 8))
    reviewed_at = None
    reviewed_by = None
    rejection_reason = None

    if status in ("approved", "rejected"):
        reviewed_at = days_ago_iso(max(age_days - 1, 0), 15)
        reviewed_by = "u-admin"
    if status == "rejected":
        rejection_reason = (
            "This isn't widely used outside your friend group yet. "
            "Please add a source or examples from social media, then resubmit."
        )

    return Slang(
        id=f"s-{status[0]}-{index + 1}",
        slug=slugify(word),
        word=word,
        meaning=meaning,
        example=example,
        origin=origin,
        category=category,
        author_id=author_id,
        status=status,
        views=views,
        created_at=created_at,
        reviewed_at=reviewed_at,
        reviewed_by=reviewed_by,
        rejection_reason=rejection_reason,
    )


def build_seed_users() -> list[UserInDB]:
    """Create demo user records (password 'demo1234' hashed with PBKDF2)."""
    demo_hash = hash_password("demo1234")
    return [
        UserInDB(
            id=uid,
            username=username,
            email=email,
            role=role,  # type: ignore[arg-type]
            joined_at=days_ago_iso(age_days),
            password_hash=demo_hash,
        )
        for uid, username, email, role, age_days in _SEED_USERS_RAW
    ]


def build_seed_slangs() -> list[Slang]:
    """Create initial approved, pending, and rejected slang entries."""
    return [
        *[_to_slang(row, i, "approved") for i, row in enumerate(_APPROVED)],
        *[_to_slang(row, i, "pending") for i, row in enumerate(_PENDING)],
        *[_to_slang(row, i, "rejected") for i, row in enumerate(_REJECTED)],
    ]
