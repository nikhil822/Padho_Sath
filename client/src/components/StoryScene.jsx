// Original artwork for the first screen: a parent and a child under a tree, sharing a book.
export default function StoryScene() {
  return (
    <svg className="scene" viewBox="0 0 328 200" aria-hidden="true">
      <rect width="328" height="200" rx="24" fill="#fde3b4" />
      <circle className="sun" cx="258" cy="48" r="24" fill="#f6b23c" />
      <path d="M0 132c50-34 104-32 158-8s116 18 170-10v62a24 24 0 0 1-24 24H24a24 24 0 0 1-24-24z" fill="#a9c98a" />
      <path d="M0 158c70-22 130-14 190-4s100 4 138-8v30a24 24 0 0 1-24 24H24a24 24 0 0 1-24-24z" fill="#7fae6b" />

      <g className="leaves">
        <path d="M58 168c4-26 4-44 0-72h16c-3 28-2 46 4 72z" fill="#8a5a35" />
        <circle cx="42" cy="82" r="26" fill="#5f9457" />
        <circle cx="88" cy="80" r="28" fill="#5f9457" />
        <circle cx="66" cy="56" r="32" fill="#6fa564" />
        <circle cx="52" cy="58" r="4" fill="#d9542b" />
        <circle cx="84" cy="70" r="4" fill="#d9542b" />
        <circle cx="70" cy="42" r="4" fill="#d9542b" />
      </g>

      {/* parent */}
      <path d="M136 176c0-36 10-56 30-56s30 20 30 56z" fill="#b4430f" />
      <path d="M146 100c-4-24 6-36 21-36s25 12 21 36c-2 14-2 24 2 34h-46c4-10 4-20 2-34z" fill="#3b2618" />
      <circle cx="168" cy="94" r="18" fill="#c98a5b" />
      <path d="M150 90c4-14 28-16 36-1-10 0-20-2-26-7-2 4-5 7-10 8z" fill="#3b2618" />
      <circle cx="162" cy="97" r="1.8" fill="#3b2618" />
      <circle cx="175" cy="97" r="1.8" fill="#3b2618" />
      <path d="M163 103c3 3 8 3 11 0" fill="none" stroke="#3b2618" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="168.5" cy="87" r="1.8" fill="#b4430f" />

      {/* child */}
      <path d="M202 178c0-26 8-40 23-40s23 14 23 40z" fill="#0f5f5c" />
      <circle cx="225" cy="121" r="17" fill="#c98a5b" />
      <path d="M208 119c-2-20 34-22 34-1-6-1-10-3-13-6-5 5-13 7-21 7z" fill="#3b2618" />
      <circle cx="219" cy="124" r="1.8" fill="#3b2618" />
      <circle cx="231" cy="124" r="1.8" fill="#3b2618" />
      <path d="M220 130c3 3 7 3 10 0" fill="none" stroke="#3b2618" strokeWidth="1.8" strokeLinecap="round" />

      {/* book, held by both */}
      <path d="M160 156c14-5 26-4 37 3 11-7 23-8 37-3v26c-14-5-26-4-37 3-11-7-23-8-37-3z" fill="#fffdf7" stroke="#8a5a35" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M197 159v26M168 163c8-2 15-1 22 2M168 170c8-2 15-1 22 2M204 165c7-3 14-4 22-2M204 172c7-3 14-4 22-2" fill="none" stroke="#c9ab7d" strokeWidth="2" strokeLinecap="round" />
      <circle cx="160" cy="167" r="6" fill="#c98a5b" />
      <circle cx="234" cy="167" r="5.5" fill="#c98a5b" />
    </svg>
  );
}
