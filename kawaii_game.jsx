
import { useState, useEffect, useRef, useCallback } from "react";

const COLS = 8;
const ROWS = 10;
const CELL = 54;
const COLORS = [
  { bg: "#ff8fab", dark: "#c9607a", light: "#ffd6e0", name: "rose" },
  { bg: "#a8d8ea", dark: "#5b9eb5", light: "#d6f0f8", name: "sky" },
  { bg: "#b5ead7", dark: "#4fa882", light: "#d8f5eb", name: "mint" },
  { bg: "#ffd6a5", dark: "#d4a043", light: "#fff0d6", name: "peach" },
  { bg: "#c9b1ff", dark: "#8060c9", light: "#e8dcff", name: "lavender" },
];

const FACES = ["✿", "❀", "✾", "❋", "✽"];

function randomColor() {
  return Math.floor(Math.random() * COLORS.length);
}

function makeGrid() {
  return Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => randomColor())
  );
}

function floodFind(grid, r, c, color, visited) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return [];
  if (visited[r][c]) return [];
  if (grid[r][c] !== color) return [];
  visited[r][c] = true;
  return [
    [r, c],
    ...floodFind(grid, r - 1, c, color, visited),
    ...floodFind(grid, r + 1, c, color, visited),
    ...floodFind(grid, r, c - 1, color, visited),
    ...floodFind(grid, r, c + 1, color, visited),
  ];
}

function getGroup(grid, r, c) {
  if (grid[r][c] === null) return [];
  const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  return floodFind(grid, r, c, grid[r][c], visited);
}

function collapseGrid(grid) {
  let g = grid.map((row) => [...row]);
  for (let c = 0; c < COLS; c++) {
    let col = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      if (g[r][c] !== null) col.push(g[r][c]);
    }
    for (let r = ROWS - 1; r >= 0; r--) {
      g[r][c] = col.length > 0 ? col.shift() : null;
    }
  }
  // remove empty columns
  let cols = [];
  for (let c = 0; c < COLS; c++) {
    if (g[ROWS - 1][c] !== null) cols.push(c);
  }
  let newG = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  cols.forEach((oc, nc) => {
    for (let r = 0; r < ROWS; r++) newG[r][nc] = g[r][oc];
  });
  return newG;
}

function isGameOver(grid) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== null && getGroup(grid, r, c).length >= 2) return false;
    }
  }
  return true;
}

function countBalls(grid) {
  let n = 0;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (grid[r][c] !== null) n++;
  return n;
}

function calcScore(size, combo) {
  return size * size * (1 + combo * 0.5);
}

const starPositions = Array.from({ length: 28 }, (_, i) => ({
  x: Math.random() * 100,
  y: Math.random() * 100,
  s: 0.5 + Math.random() * 1.2,
  d: 1.5 + Math.random() * 3,
  delay: Math.random() * 4,
}));

export default function Game() {
  const [grid, setGrid] = useState(makeGrid);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hover, setHover] = useState([]);
  const [pops, setPops] = useState([]);
  const [phase, setPhase] = useState("play"); // play | over | win
  const [shake, setShake] = useState(false);
  const [comboFlash, setComboFlash] = useState(null);
  const [sparkles, setSparkles] = useState([]);
  const popId = useRef(0);

  const addSparkles = useCallback((cells) => {
    const news = cells.slice(0, 8).map((_, i) => ({
      id: popId.current++,
      x: Math.random() * 100,
      y: Math.random() * 100,
    }));
    setSparkles((s) => [...s, ...news]);
    setTimeout(() => setSparkles((s) => s.filter((sp) => !news.find((n) => n.id === sp.id))), 800);
  }, []);

  const handleClick = useCallback(
    (r, c) => {
      if (phase !== "play") return;
      const group = getGroup(grid, r, c);
      if (group.length < 2) {
        setShake(true);
        setTimeout(() => setShake(false), 400);
        setCombo(0);
        return;
      }

      const newCombo = combo + 1;
      const pts = Math.round(calcScore(group.length, newCombo));
      const newScore = score + pts;

      // pop animation
      const pid = popId.current++;
      setPops((p) => [...p, { id: pid, x: c * CELL + CELL / 2, y: r * CELL + CELL / 2, pts, combo: newCombo }]);
      setTimeout(() => setPops((p) => p.filter((x) => x.id !== pid)), 900);

      addSparkles(group);
      setComboFlash(newCombo > 1 ? newCombo : null);
      setTimeout(() => setComboFlash(null), 700);

      let newGrid = grid.map((row) => [...row]);
      group.forEach(([gr, gc]) => (newGrid[gr][gc] = null));
      newGrid = collapseGrid(newGrid);

      const remaining = countBalls(newGrid);
      setGrid(newGrid);
      setScore(newScore);
      setCombo(newCombo);
      if (newScore > best) setBest(newScore);

      if (remaining === 0) {
        setPhase("win");
        setScore((s) => s + 1000);
      } else if (isGameOver(newGrid)) {
        setPhase("over");
      }
    },
    [grid, phase, score, combo, best, addSparkles]
  );

  const handleHover = useCallback(
    (r, c) => {
      if (phase !== "play") return;
      const group = getGroup(grid, r, c);
      setHover(group.map(([gr, gc]) => `${gr}-${gc}`));
    },
    [grid, phase]
  );

  const restart = () => {
    setGrid(makeGrid());
    setScore(0);
    setCombo(0);
    setPhase("play");
    setHover([]);
    setPops([]);
    setSparkles([]);
  };

  const W = COLS * CELL;
  const H = ROWS * CELL;

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg,#1a0a2e 0%,#2d1b4e 40%,#1a2a3a 100%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px 12px",
      fontFamily: "'Nunito', sans-serif",
      position: "relative",
      overflow: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900;1000&family=Fredoka+One&display=swap');
        * { box-sizing: border-box; }
        @keyframes twinkle { 0%,100%{opacity:.2;transform:scale(1)} 50%{opacity:1;transform:scale(1.4)} }
        @keyframes floatUp { 0%{opacity:1;transform:translateY(0) scale(1)} 100%{opacity:0;transform:translateY(-60px) scale(1.3)} }
        @keyframes popBall { 0%{transform:scale(1)} 40%{transform:scale(1.35)} 100%{transform:scale(0) rotate(40deg)} }
        @keyframes shakeCel { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-5px)} 60%{transform:translateX(5px)} }
        @keyframes comboIn { 0%{opacity:0;transform:scale(0.5) rotate(-12deg)} 60%{transform:scale(1.3) rotate(4deg)} 100%{opacity:1;transform:scale(1) rotate(0)} }
        @keyframes sparkleOut { 0%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(0) translateY(-20px)} }
        @keyframes slideUp { from{opacity:0;transform:translateY(30px)} to{opacity:1;transform:translateY(0)} }
        @keyframes pulse { 0%,100%{opacity:0.6} 50%{opacity:1} }
        @keyframes glowPulse { 0%,100%{box-shadow:0 0 20px rgba(200,160,255,0.3)} 50%{box-shadow:0 0 40px rgba(200,160,255,0.7)} }
        .cell-btn { transition: transform 0.12s, filter 0.12s; }
        .cell-btn:hover { cursor: pointer; }
        .cell-hovered { transform: scale(1.12) !important; filter: brightness(1.2) !important; z-index: 2; }
        .cell-popping { animation: popBall 0.28s ease-in forwards; }
      `}</style>

      {/* Stars */}
      {starPositions.map((st, i) => (
        <div key={i} style={{
          position: "absolute",
          left: `${st.x}%`, top: `${st.y}%`,
          width: `${st.s * 4}px`, height: `${st.s * 4}px`,
          borderRadius: "50%",
          background: "white",
          animation: `twinkle ${st.d}s ease-in-out infinite`,
          animationDelay: `${st.delay}s`,
          pointerEvents: "none",
          opacity: 0.3,
        }} />
      ))}

      {/* Header */}
      <div style={{ animation: "slideUp 0.5s ease", marginBottom: 16, textAlign: "center" }}>
        <div style={{
          fontFamily: "'Fredoka One', cursive",
          fontSize: 32,
          color: "white",
          letterSpacing: 2,
          textShadow: "0 0 20px rgba(200,160,255,0.8), 0 2px 4px rgba(0,0,0,0.4)",
          lineHeight: 1,
        }}>Blossom Pop</div>
        <div style={{ fontSize: 12, color: "rgba(200,180,255,0.7)", letterSpacing: 3, marginTop: 3, fontWeight: 700 }}>
          MATCH 2+ TO POP
        </div>
      </div>

      {/* Score row */}
      <div style={{
        display: "flex", gap: 12, marginBottom: 14,
        animation: "slideUp 0.5s ease 0.1s both",
      }}>
        {[
          { label: "SCORE", value: score, accent: "#ff8fab" },
          { label: "BEST", value: best, accent: "#ffd6a5" },
          { label: "COMBO", value: `×${combo}`, accent: "#c9b1ff" },
        ].map(({ label, value, accent }) => (
          <div key={label} style={{
            background: "rgba(255,255,255,0.07)",
            border: `1px solid rgba(255,255,255,0.12)`,
            borderRadius: 16,
            padding: "8px 18px",
            textAlign: "center",
            backdropFilter: "blur(8px)",
          }}>
            <div style={{ fontSize: 9, fontWeight: 800, color: accent, letterSpacing: 2, marginBottom: 2 }}>{label}</div>
            <div style={{ fontFamily: "'Fredoka One'", fontSize: 22, color: "white", lineHeight: 1 }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Combo flash */}
      {comboFlash && (
        <div style={{
          position: "absolute",
          top: "30%",
          fontFamily: "'Fredoka One'",
          fontSize: 52,
          color: "#ffd6a5",
          textShadow: "0 0 30px rgba(255,200,100,0.9)",
          animation: "comboIn 0.6s ease forwards",
          pointerEvents: "none",
          zIndex: 100,
        }}>×{comboFlash} COMBO!</div>
      )}

      {/* Game board */}
      <div style={{
        position: "relative",
        animation: `slideUp 0.5s ease 0.2s both${shake ? ", shakeCel 0.4s ease" : ""}`,
      }}>
        <div style={{
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 24,
          padding: 10,
          backdropFilter: "blur(12px)",
          animation: "glowPulse 3s ease-in-out infinite",
          position: "relative",
          overflow: "hidden",
        }}>
          {/* Grid */}
          <div style={{
            display: "grid",
            gridTemplateColumns: `repeat(${COLS}, ${CELL}px)`,
            gridTemplateRows: `repeat(${ROWS}, ${CELL}px)`,
            gap: 0,
            position: "relative",
          }}>
            {grid.map((row, r) =>
              row.map((colorIdx, c) => {
                const key = `${r}-${c}`;
                const isHov = hover.includes(key);
                const isEmpty = colorIdx === null;
                const col = !isEmpty ? COLORS[colorIdx] : null;
                const group = !isEmpty ? getGroup(grid, r, c) : [];
                const canPop = group.length >= 2;

                return (
                  <div
                    key={key}
                    style={{
                      width: CELL, height: CELL,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      position: "relative",
                    }}
                    onMouseEnter={() => !isEmpty && handleHover(r, c)}
                    onMouseLeave={() => setHover([])}
                    onClick={() => !isEmpty && handleClick(r, c)}
                  >
                    {!isEmpty && (
                      <div
                        className={`cell-btn${isHov ? " cell-hovered" : ""}`}
                        style={{
                          width: CELL - 10,
                          height: CELL - 10,
                          borderRadius: "50%",
                          background: isHov ? col.bg : col.bg,
                          boxShadow: isHov
                            ? `0 0 0 3px white, 0 0 18px ${col.bg}, 0 4px 12px rgba(0,0,0,0.4)`
                            : `inset 0 -4px 0 ${col.dark}, inset 0 4px 8px rgba(255,255,255,0.4), 0 4px 10px rgba(0,0,0,0.3)`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 18,
                          userSelect: "none",
                          cursor: canPop ? "pointer" : "default",
                          transition: "box-shadow 0.15s, transform 0.12s",
                          position: "relative",
                          overflow: "hidden",
                        }}
                      >
                        <div style={{
                          position: "absolute",
                          top: 6, left: "50%",
                          transform: "translateX(-50%)",
                          width: "40%", height: "20%",
                          borderRadius: "50%",
                          background: "rgba(255,255,255,0.5)",
                          pointerEvents: "none",
                        }} />
                        <span style={{ fontSize: 16, opacity: 0.85, marginTop: 4 }}>
                          {FACES[colorIdx]}
                        </span>
                        {isHov && (
                          <div style={{
                            position: "absolute",
                            inset: 0,
                            borderRadius: "50%",
                            border: "2.5px solid rgba(255,255,255,0.8)",
                            animation: "pulse 0.6s ease-in-out infinite",
                            pointerEvents: "none",
                          }} />
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Pop score labels */}
          {pops.map((p) => (
            <div key={p.id} style={{
              position: "absolute",
              left: p.x,
              top: p.y,
              transform: "translate(-50%,-50%)",
              pointerEvents: "none",
              animation: "floatUp 0.9s ease forwards",
              fontFamily: "'Fredoka One'",
              fontSize: p.combo > 2 ? 26 : 18,
              color: p.combo > 2 ? "#ffd6a5" : "white",
              textShadow: "0 0 12px rgba(255,200,100,0.8)",
              zIndex: 50,
              whiteSpace: "nowrap",
            }}>
              +{p.pts}{p.combo > 1 ? ` ×${p.combo}` : ""}
            </div>
          ))}
        </div>

        {/* Overlay: Game over / Win */}
        {phase !== "play" && (
          <div style={{
            position: "absolute",
            inset: 0,
            borderRadius: 24,
            background: "rgba(20,10,40,0.88)",
            backdropFilter: "blur(10px)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            animation: "slideUp 0.4s ease",
            zIndex: 200,
          }}>
            <div style={{
              fontFamily: "'Fredoka One'",
              fontSize: 42,
              color: phase === "win" ? "#ffd6a5" : "#ff8fab",
              textShadow: `0 0 30px ${phase === "win" ? "rgba(255,210,100,0.8)" : "rgba(255,100,130,0.8)"}`,
              lineHeight: 1,
            }}>
              {phase === "win" ? "You Win!" : "Game Over"}
            </div>
            <div style={{ color: "rgba(200,180,255,0.8)", fontSize: 14, fontWeight: 700, letterSpacing: 1 }}>
              {phase === "win" ? "+1000 bonus! " : ""}Final Score
            </div>
            <div style={{
              fontFamily: "'Fredoka One'",
              fontSize: 56,
              color: "white",
              lineHeight: 1,
              textShadow: "0 0 20px rgba(200,160,255,0.6)",
            }}>{score}</div>
            {score >= best && score > 0 && (
              <div style={{
                background: "rgba(255,214,165,0.15)",
                border: "1px solid rgba(255,214,165,0.4)",
                borderRadius: 12,
                padding: "4px 16px",
                fontSize: 12,
                fontWeight: 800,
                color: "#ffd6a5",
                letterSpacing: 2,
              }}>NEW BEST!</div>
            )}
            <button
              onClick={restart}
              style={{
                marginTop: 8,
                background: "linear-gradient(135deg, #ff8fab, #c9b1ff)",
                border: "none",
                borderRadius: 20,
                padding: "13px 40px",
                fontFamily: "'Fredoka One'",
                fontSize: 20,
                color: "white",
                cursor: "pointer",
                boxShadow: "0 4px 20px rgba(200,140,255,0.4), 0 2px 0 rgba(0,0,0,0.2)",
                transition: "transform 0.12s",
              }}
              onMouseEnter={e => e.currentTarget.style.transform = "scale(1.07)"}
              onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
            >Play Again</button>
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={{
        marginTop: 16,
        display: "flex",
        gap: 8,
        animation: "slideUp 0.5s ease 0.3s both",
      }}>
        {COLORS.map((col, i) => (
          <div key={i} style={{
            width: 22, height: 22,
            borderRadius: "50%",
            background: col.bg,
            boxShadow: `inset 0 -2px 0 ${col.dark}, 0 2px 6px rgba(0,0,0,0.3)`,
          }} />
        ))}
      </div>
      <div style={{
        marginTop: 8,
        fontSize: 11,
        color: "rgba(200,180,255,0.5)",
        letterSpacing: 2,
        fontWeight: 700,
        animation: "slideUp 0.5s ease 0.35s both",
      }}>CLICK GROUPS OF 2 OR MORE</div>
    </div>
  );
}
