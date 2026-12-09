import { ArrowRight, BookOpen, Flame, Keyboard, RotateCcw } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { prefetch, useAtlas, useEntry } from "../atlas/context";
import { getVocabLevel, matchesVocabLevel, VOCAB_LEVELS, type VocabLevelId } from "../atlas/levels";
import { go, openWord } from "../lib/router";
import { cue } from "../lib/sound";
import { hashSeed } from "../lib/text";
import { buildSession, masteredCount, todayPlan } from "../store/session";
import { isMastered } from "../store/srs";
import { dayKey, store, useStore } from "../store/store";
import { Highlight, Pronounce } from "../ui/EntryView";
import { Illustration } from "../ui/Illustration";
import { Ring } from "../ui/Ring";

const Galaxy = lazy(() => import("../galaxy/Galaxy").then((m) => ({ default: m.Galaxy })));

const BRAND = `${import.meta.env.BASE_URL}brand`;

function greeting(h: number) {
  if (h < 5) return "夜深了";
  if (h < 11) return "早上好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function streakOf(days: Record<string, { r: number }>) {
  let n = 0;
  const d = new Date();
  if (!(days[dayKey(d)]?.r > 0)) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]?.r > 0) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function Today({ paused = false }: { paused?: boolean }) {
  const atlas = useAtlas();
  const progress = useStore((s) => s.progress);
  const settings = useStore((s) => s.settings);
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setTick(Date.now());
    const id = window.setInterval(refresh, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const currentLevel = getVocabLevel(settings.vocabLevel);
  const plan = useMemo(() => todayPlan(atlas, progress, settings, tick), [atlas, progress, settings, tick]);

  const firstIds = [...plan.due.slice(0, 4), ...plan.fresh.slice(0, 6)].join(",");
  useEffect(() => {
    const ids = firstIds.split(",").filter(Boolean);
    const t = window.setTimeout(() => void prefetch(atlas, ids), 800);
    return () => window.clearTimeout(t);
  }, [atlas, firstIds]);

  const now = new Date(tick);
  const streak = streakOf(progress.days);
  const active = progress.session && !progress.session.finished ? progress.session : null;
  const knownSet = useMemo(() => new Set(progress.known ?? []), [progress.known]);

  const levelStats = useMemo(() => {
    const byId = new Map<VocabLevelId, { total: number; seen: number; mastered: number; unseen: number }>();
    for (const lv of VOCAB_LEVELS) {
      byId.set(lv.id, { total: 0, seen: 0, mastered: 0, unseen: 0 });
    }
    for (const w of atlas.words) {
      const c = progress.cards[w.id];
      const known = knownSet.has(w.id);
      const isSeen = Boolean(c || known);
      const isDone = Boolean(known || isMastered(c));
      for (const lv of VOCAB_LEVELS) {
        if (lv.id === "ielts" || lv.cefrIndices.includes(w.cefr)) {
          const st = byId.get(lv.id)!;
          st.total += 1;
          if (isSeen) st.seen += 1;
          else st.unseen += 1;
          if (isDone) st.mastered += 1;
        }
      }
    }
    return byId;
  }, [atlas, progress.cards, knownSet]);

  const activeStat = levelStats.get(currentLevel.id) ?? { total: atlas.count, seen: 0, mastered: 0, unseen: atlas.count };
  const totalReady = plan.due.length + plan.fresh.length;
  const mistakeIds = useMemo(
    () =>
      progress.mistakes.filter((id) => {
        const ref = atlas.byId.get(id);
        return !!ref && matchesVocabLevel(ref, settings.vocabLevel);
      }),
    [atlas, progress.mistakes, settings.vocabLevel],
  );

  const start = (opts?: { reviewOnly?: boolean; newOnly?: boolean; resume?: boolean }) => {
    if (!opts?.resume) {
      const s = buildSession(atlas, progress, settings, {
        reviewOnly: opts?.reviewOnly,
        newOnly: opts?.newOnly,
      });
      if (!s.steps.length) return;
      store.progress((p) => ({ ...p, session: s }));
    }
    if (settings.sfx) void cue("start");
    go({ page: "learn" });
  };

  const startMistakes = () => {
    if (!mistakeIds.length) return;
    const s = buildSession(atlas, progress, settings, { ids: mistakeIds.slice(0, 20) });
    if (!s.steps.length) return;
    store.progress((p) => ({ ...p, session: s }));
    if (settings.sfx) void cue("start");
    go({ page: "learn" });
  };

  const selectLevel = (id: VocabLevelId) => {
    if (settings.vocabLevel === id) return;
    store.settings({ vocabLevel: id });
  };

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    return { k, label: "日一二三四五六"[d.getDay()], v: progress.days[k]?.r ?? 0, today: i === 6 };
  });

  const learned = Object.keys(progress.cards).length;
  const mastered = masteredCount(progress);
  const teaser = plan.fresh.slice(0, 5).map((id) => atlas.byId.get(id)!).filter(Boolean);

  return (
    <div className="page today">
      <header className="greet">
        <p className="eyebrow">
          {now.getMonth() + 1}月{now.getDate()}日 · 星期{"日一二三四五六"[now.getDay()]}
        </p>
        <h1 className="display">{greeting(now.getHours())}，探索者。</h1>
      </header>

      <section className="panel level-picker-panel" aria-label="词库等级分类">
        <div className="panel-head">
          <h3 className="eyebrow">选择词库等级</h3>
          <span className="legend">
            <i className="lg-seen" /> 已学 <i className="lg-done" /> 已掌握
          </span>
        </div>
        <div className="vocab-level-grid" role="radiogroup" aria-label="词库分类">
          {VOCAB_LEVELS.map((lv) => {
            const st = levelStats.get(lv.id)!;
            const selected = settings.vocabLevel === lv.id;
            const seenPct = Math.round((st.seen / Math.max(1, st.total)) * 100);
            const donePct = Math.round((st.mastered / Math.max(1, st.total)) * 100);
            return (
              <div
                key={lv.id}
                role="radio"
                aria-checked={selected}
                tabIndex={0}
                className={`vocab-level-card ${selected ? "is-on" : ""}`}
                onClick={() => selectLevel(lv.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectLevel(lv.id);
                  }
                }}
              >
                <div className="vocab-level-top">
                  <span className={`chip chip-level lv-${lv.tone}`}>{lv.cefrTag}</span>
                  {selected && <span className="vocab-level-active">当前</span>}
                </div>
                <strong className="vocab-level-name">{lv.name}</strong>
                <p className="vocab-level-desc">{lv.desc}</p>
                <div className="vocab-level-bar" aria-hidden="true">
                  <i className="bar-seen" style={{ width: `${seenPct}%` }} />
                  <i className="bar-done" style={{ width: `${donePct}%` }} />
                </div>
                <div className="vocab-level-foot">
                  <span>
                    已学 <b>{st.seen.toLocaleString()}</b> / {st.total.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    className="link vocab-level-browse"
                    onClick={(e) => {
                      e.stopPropagation();
                      go({ page: "atlas", level: lv.id });
                    }}
                  >
                    图鉴
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className={`journey ${totalReady === 0 && !active ? "is-clear" : ""}`}>
        <img className="journey-art" src={`${BRAND}/hero.webp`} alt="" fetchPriority="high" />
        <div className="journey-body">
          <p className="eyebrow eyebrow-light">
            当前词库 · {currentLevel.name}（{activeStat.total.toLocaleString()} 词）
          </p>
          {totalReady > 0 ? (
            <>
              <h2>
                {plan.due.length > 0 && (
                  <>
                    待复习 <b>{plan.due.length}</b>
                  </>
                )}
                {plan.due.length > 0 && activeStat.unseen > 0 && <i> · </i>}
                {activeStat.unseen > 0 && (
                  <>
                    未学 <b>{activeStat.unseen.toLocaleString()}</b>
                  </>
                )}
              </h2>
              <p className="journey-lede">
                自由节奏学习，不设每日任务上限。FSRS 自动安排遗忘临界点复习。
              </p>
            </>
          ) : (
            <>
              <h2>{currentLevel.name}已全部点亮。</h2>
              <p className="journey-lede">当前没有到期复习词。可以切换到其他等级，或去图鉴与练习巩固。</p>
            </>
          )}
          {teaser.length > 0 && (
            <div className="teaser" aria-label="接下来将遇见的新词">
              {teaser.map((w, i) => (
                <Illustration key={w.id} src={atlas.img(w, "thumb")} word={w.word} topic={w.topic} className={`teaser-${i}`} />
              ))}
              <span>即将遇见的新词</span>
            </div>
          )}
          <div className="journey-actions">
            {totalReady > 0 && (
              <button className="btn btn-primary btn-xl" onClick={() => start()}>
                开始学习 {currentLevel.short} <ArrowRight size={20} />
              </button>
            )}
            {active && (
              <button className="btn btn-glass" onClick={() => start({ resume: true })}>
                继续上次进度（剩 {active.steps.length - active.index} 步）
              </button>
            )}
            {plan.due.length > 0 && plan.fresh.length > 0 && (
              <>
                <button className="btn btn-glass" onClick={() => start({ reviewOnly: true })}>
                  只复习 ({plan.due.length})
                </button>
                <button className="btn btn-glass" onClick={() => start({ newOnly: true })}>
                  只学新词
                </button>
              </>
            )}
            {mistakeIds.length > 0 && (
              <button className="btn btn-glass" onClick={startMistakes}>
                <RotateCcw size={16} /> 复习错词 ({mistakeIds.length})
              </button>
            )}
            <button className="btn btn-glass" onClick={() => go({ page: "atlas", level: currentLevel.id })}>
              <BookOpen size={17} /> 浏览{currentLevel.short}图鉴
            </button>
            {totalReady === 0 && (
              <button className="btn btn-glass" onClick={() => go({ page: "practice" })}>
                <Keyboard size={18} /> 打字练习
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="today-grid">
        <WordOfDay levelId={currentLevel.id} />

        <section className="panel streak-panel">
          <div className="panel-head">
            <h3 className="eyebrow">学习记录</h3>
            <span className={`streak ${streak ? "is-on" : ""}`}>
              <Flame size={16} /> 连续 {streak} 天
            </span>
          </div>
          <div className="streak-body">
            <Ring value={activeStat.total ? activeStat.seen / activeStat.total : 0} size={112} stroke={8} tone="terra">
              <b>{Math.round((activeStat.seen / Math.max(1, activeStat.total)) * 100)}%</b>
              <small>{currentLevel.short}进度</small>
            </Ring>
            <ol className="week">
              {week.map((d) => (
                <li key={d.k} className={`${d.v ? "is-on" : ""} ${d.today ? "is-today" : ""}`} title={`${d.k}：${d.v} 题`}>
                  <span style={{ "--h": Math.min(1, d.v / 40) } as React.CSSProperties} />
                  <small>{d.label}</small>
                </li>
              ))}
            </ol>
          </div>
          <dl className="mini-stats">
            <div>
              <dt>已点亮</dt>
              <dd>{learned.toLocaleString()}</dd>
            </div>
            <div>
              <dt>已掌握</dt>
              <dd>{mastered.toLocaleString()}</dd>
            </div>
            <div>
              <dt>全部词汇</dt>
              <dd>{atlas.count.toLocaleString()}</dd>
            </div>
          </dl>
        </section>

        <GalaxyPanel learned={learned} total={atlas.count} paused={paused} />
        <Topics />
      </div>
    </div>
  );
}

function GalaxyPanel({ learned, total, paused }: { learned: number; total: number; paused: boolean }) {
  const ids = useStore((s) => s.progress.cards);
  const todayIds = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Object.entries(ids)
      .filter(([, c]) => c.seen >= start.getTime())
      .map(([id]) => id);
  }, [ids]);
  return (
    <section className="galaxy-panel" onClick={() => go({ page: "atlas", view: "galaxy" })} role="link" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && go({ page: "atlas", view: "galaxy" })}>
      {paused ? (
        <div className="galaxy galaxy-mini" aria-hidden="true" />
      ) : (
        <Suspense fallback={<div className="galaxy galaxy-mini" aria-hidden="true" />}>
          <Galaxy mode="mini" highlight={todayIds} paused={paused} />
        </Suspense>
      )}
      <div className="galaxy-panel-copy">
        <p className="eyebrow eyebrow-light">你的词汇星图</p>
        <h3>
          已点亮 <b>{learned.toLocaleString()}</b> 颗星
        </h3>
        <p>{learned ? `还有 ${(total - learned).toLocaleString()} 颗在等你。金色是今天新点亮的。` : `${total.toLocaleString()} 个词是 ${total.toLocaleString()} 颗星。学会一个，就点亮一颗。`}</p>
        <span className="btn btn-glass">
          进入星图 <ArrowRight size={18} />
        </span>
      </div>
    </section>
  );
}

function WordOfDay({ levelId }: { levelId: VocabLevelId }) {
  const atlas = useAtlas();
  const pick = useMemo(() => {
    const pool = atlas.words.filter((w) => matchesVocabLevel(w, levelId) && w.media & 1);
    const list = pool.length ? pool : atlas.words;
    return list[hashSeed(`${dayKey()}-${levelId}`) % list.length];
  }, [atlas, levelId]);
  const { entry } = useEntry(pick?.id);
  if (!pick) return null;
  return (
    <section className="panel wotd" onClick={() => openWord(pick.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && openWord(pick.id)} aria-label={`推荐一词：${pick.word}`}>
      <Illustration src={atlas.img(pick)} word={pick.word} topic={pick.topic} className="wotd-art" />
      <div className="wotd-body">
        <h3 className="eyebrow">推荐一词</h3>
        <p className="wotd-word" lang="en">
          {pick.word}
        </p>
        {entry && (
          <div onClick={(e) => e.stopPropagation()}>
            <Pronounce entry={entry} refw={pick} />
          </div>
        )}
        <p className="wotd-zh">{pick.zh}</p>
        {entry?.ex[0] && (
          <p className="wotd-ex" lang="en">
            <Highlight text={entry.ex[0].en} word={entry.w} />
          </p>
        )}
      </div>
    </section>
  );
}

function Topics() {
  const atlas = useAtlas();
  const counts = useMemo(() => {
    const c = new Array(atlas.topics.length).fill(0);
    atlas.words.forEach((w) => c[w.topic]++);
    return c;
  }, [atlas]);
  return (
    <section className="topics-panel">
      <div className="panel-head">
        <h3 className="eyebrow">按话题探索</h3>
        <button className="link" onClick={() => go({ page: "atlas" })}>
          打开图鉴
        </button>
      </div>
      <ul className="topic-tiles">
        {atlas.topics.map(([key, name], i) => (
          <li key={key}>
            <button onClick={() => go({ page: "atlas", topic: key })}>
              <img src={`${BRAND}/topic-${key}.webp`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
              <span>
                <b>{name}</b>
                <small>{counts[i]} 个词</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
