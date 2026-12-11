#!/usr/bin/env python3
"""Privacy scrub used when the review corpus is built (and once over the raw Google Play cache).

The store feeds are harvested without reviewer names / avatars, but personal data can still sit inside text:
  * developer replies greet the reviewer by first name ("Hi Maria, thanks ...")  -> "[name]"
  * e-mail addresses (mostly support addresses in developer replies)            -> "[email]"
  * social-media handles typed by reviewers ("my Instagram @...")               -> "[handle]"
  * a reviewer signing off with a first name ("Thanks, Sam")                    -> "[name]"
Heuristic, deliberately conservative about ordinary sentence openers ("Hi there", "Thanks for ...").
"""
import re

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]*\w")
HANDLE = re.compile(r"(?<![\w.@/])@[A-Za-z0-9_.]{3,}")
# capitalised words that open a sentence in replies and are not names
NOT_NAME = set("""Thank Thanks We Could Please Sorry Your This Our It If You Unfortunately Apologies Glad So That The There I As At For In On
To With Can Have Just Great Good Love Happy Appreciate Hope Let What When Yes No Oh Wow Team Everyone All Friend Member User Customer Sweat Centr
FitOn Fiton BODi Bodi Peloton Playbook EvolveYou Evolve Alive Gymondo Shred SHRED Tonal Nike Body Coach Android Apple Google Welcome Congrats
Congratulations Awesome Amazing Hello Hi Hey Dear Regarding Upon After Once While Since Due Although Not Any Some Many Such These Those How Why Is
Are Was Were Do Does Did Will Would Should May Might Must Shall Per Also And But Or Yet Still Here Now Then Today Kindly Absolutely Wonderful Fantastic
Lovely Brilliant Super Okay Ok Sure Noted Understood Appreciated Dearest Valued Subscriber Athlete Champ Legend Mate Lovely""".split())
SALUT = re.compile(r"^(\s*(?:Hi|Hello|Hey|Hiya|Dear|Hallo|Hola|Good (?:morning|afternoon|evening))[ ,!-]*\s+)([A-Z][\w'’-]+)((?:\s[A-Z][\w'’-]+)?)(?=\W|$)")
BARE = re.compile(r"^(\s*)([A-Z][a-z'’-]{2,})(?=,\s)")
MID = re.compile(r"((?:review|feedback|rating|message|comment|update|us|thanks|thank you|sorry|patience|support|hear that|hear this|experience|kind words),\s)([A-Z][a-z'’-]{2,})(?=[.!,])")
SIGNOFF = re.compile(r"((?i:thanks|thank you|regards|cheers|sincerely|best|best wishes|kind regards|yours),\s+)([A-Z][a-z]+)(\s*(?::-?\)|🙂|😊|❤️)?\s*)$")
COACHES = set("Whitney Kayla Kelsey Krissy Joe Chris Sweat Centr Nike Peloton Ladder Shred Tonal Alive Apple Team".split())


def scrub_reply(text):
    if not text:
        return text, 0
    n = 0
    text, k = EMAIL.subn("[email]", text); n += k

    def sal(m):
        nonlocal n
        if m.group(2) in NOT_NAME:
            return m.group(0)
        n += 1
        # keep a second capitalised word unless it looks like a surname (i.e. it is an ordinary sentence opener)
        second = m.group(3) if m.group(3).strip() in NOT_NAME else ""
        return m.group(1) + "[name]" + second
    text = SALUT.sub(sal, text, count=1)

    def bare(m):
        nonlocal n
        if m.group(2) in NOT_NAME:
            return m.group(0)
        n += 1
        return m.group(1) + "[name]"
    text = BARE.sub(bare, text, count=1)

    def mid(m):
        nonlocal n
        if m.group(2) in NOT_NAME:
            return m.group(0)
        n += 1
        return m.group(1) + "[name]"
    text = MID.sub(mid, text)
    return text, n


def scrub_review(text):
    if not text:
        return text, 0
    n = 0
    text, k = EMAIL.subn("[email]", text); n += k
    text, k = HANDLE.subn("[handle]", text); n += k

    def so(m):
        nonlocal n
        if m.group(2) in COACHES or m.group(2) in NOT_NAME:
            return m.group(0)
        n += 1
        return m.group(1) + "[name]" + m.group(3)
    text = SIGNOFF.sub(so, text)
    return text, n
