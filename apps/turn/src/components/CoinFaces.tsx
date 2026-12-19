/**
 * Coin faces for the d2 in Heads/Tails mode: the Horse Pocket horse head (from the portal mark,
 * `apps/portal/public/favicon.svg`) for Heads, and a matching horse tail for Tails. Both are
 * drawn in the portal mark's 64x64 space and placed inside the coin's inner ring.
 */

export function HorseHeadFace() {
  return (
    <g className="coin-art">
      <path className="coin-art-fill" d="M25.5 14 C33.5 10.5, 43.5 12.8, 49.5 18 L46 19.5 C51 21.5, 54.5 25.5, 55.5 31 L51.5 31.5 C54.5 35.5, 56 40.5, 55.5 46 L52 45.5 C54 50, 54.5 55, 54.5 60.5 L42 60.5 C39.5 52.5, 37.5 46, 34 40 C34.5 31.5, 33 22, 25.5 14 Z" />
      <path className="coin-art-fill" d="M16.5 14.5 C19.5 13.5, 24 13.5, 27 16 L24.5 20.5 C21.5 19.5, 17.5 20.5, 14.5 23.5 C14.5 19.5, 15 16.5, 16.5 14.5 Z" />
      <path className="coin-art-ear" d="M15.2 17.5 L14 8 L20.8 14.2" />
      <path className="coin-art-ear" d="M21 15 L24.5 7 L28.5 16" />
      <path className="coin-art-line" d="M15.5 19.2 C13.5 22.5, 13 24.5, 13.8 26.5 C12.2 31.5, 10.8 36.8, 10.4 40.2 C10 44.4, 12.2 48.2, 16.5 48.8 C20.8 49.4, 25.6 47.8, 29.6 44.6 C33.2 41.6, 35 37.4, 35 31.8 C35 26, 33 20.5, 29 16.5" strokeWidth="4" />
      <path className="coin-art-line" d="M31.2 43.8 L42.5 60.5" strokeWidth="4.2" />
      <path className="coin-art-fill" d="M20.5 26.8 C22.8 24.6, 26.5 24.6, 28.2 26.4 C26.4 28.6, 22.8 28.8, 20.5 26.8 Z" />
      <path className="coin-art-line" d="M13.8 40.2 C14.8 39.8, 16.2 40.6, 15.8 42.1" strokeWidth="2.8" />
      <path className="coin-art-line" d="M14.2 45.8 C15.8 46.2, 17.4 45.6, 18.8 44.4" strokeWidth="2.5" />
    </g>
  );
}

export function HorseTailFace() {
  return (
    <g className="coin-art">
      <path
        className="coin-art-fill"
        d="M30 6.5 C30 5.6, 30.6 5.2, 31.5 5.2 H38 C39 5.2, 39.5 5.7, 39.5 6.6 V10.5 C45 13, 48 19, 47.5 26 C47 33, 44 39, 40 44 C36.5 48.5, 34 53, 33 59 C31.5 55, 30.5 52, 28.5 49.5 C27.5 53, 26 55.5, 23.5 57.5 C24 52, 23 47.5, 21.5 43.5 C19 37, 18.5 29, 21 22 C23 16.5, 26.5 12.5, 30 10.5 Z"
      />
      <path className="coin-art-hair" d="M34 13 C31 20, 29 28, 29.5 36 M40 15 C42 21, 41.5 28, 39 34" />
    </g>
  );
}
