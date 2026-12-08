const rice = Array.from({ length: 78 }, (_, i) => {
  const a = i * 2.4,
    r = Math.sqrt(i / 78);
  const x = 82 + 46 * r * Math.cos(a),
    y = 136 + 20 * r * Math.sin(a);
  return (
    <path
      key={i}
      d={`M${x} ${y}q2 -3 5 -1`}
      fill="none"
      stroke={i % 3 ? "#dcd7af" : "#ede8c8"}
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  );
});
export function LunchArt() {
  return (
    <svg className="lunch-art" viewBox="0 0 380 225" aria-hidden="true">
      <defs>
        <pattern id="wood" width="24" height="13" patternUnits="userSpaceOnUse">
          <path
            d="M1 5q10 -2 19 0M5 10h6"
            fill="none"
            stroke="#805129"
            opacity=".16"
          />
        </pattern>
        <pattern
          id="ricebowl"
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="m0 14 7-12 7 12M2 13l5-7 5 7"
            stroke="#729a8e"
            fill="none"
            strokeWidth="1.8"
          />
        </pattern>
      </defs>
      <g transform="translate(21 17) rotate(-9 166 101)">
        <path
          d="M29 43Q30 33 45 33h215q10 0 17 10l56 112q6 12-9 17l-244 14q-10 1-16-10L21 60q-4-11 8-17"
          fill="#173f32"
          opacity=".5"
          transform="translate(5 9)"
        />
        <path
          d="M29 43Q30 33 45 33h215q10 0 17 10l56 112q6 12-9 17l-244 14q-10 1-16-10L21 60q-4-11 8-17"
          fill="#ba8550"
        />
        <path
          d="M29 42q0-8 16-9h214q10 0 15 10l54 108q4 10-9 13L78 179q-10 0-15-10L23 57q-4-10 6-15"
          fill="#efc88a"
          stroke="#f8dfac"
          strokeWidth="3"
        />
        <path
          d="m35 48 222-5 57 108-237 15z"
          fill="#dbad72"
          stroke="#bd9058"
          strokeWidth="2"
        />
        <path d="m35 48 222-5 57 108-237 15z" fill="url(#wood)" />
        {/* Grilled fish on an oval porcelain plate */}
        <ellipse
          cx="149"
          cy="68"
          rx="66"
          ry="27"
          fill="#8e744a"
          opacity=".25"
        />
        <ellipse cx="149" cy="64" rx="66" ry="27" fill="#b8c4ae" />
        <ellipse cx="149" cy="61" rx="65" ry="26" fill="#fffbdf" />
        <ellipse
          cx="149"
          cy="61"
          rx="56"
          ry="20"
          fill="none"
          stroke="#bac5a2"
          strokeWidth="2"
        />
        <path
          d="m101 65 16-12q21-12 54-7l15 8-5 10q-26 11-57 9z"
          fill="#9c5c32"
        />
        <path
          d="m101 61 17-12q28-10 53-7l15 8-10 10q-29 13-59 8z"
          fill="#dc9255"
        />
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            d={`m${119 + 15 * i} ${49 - i}q5 5 4 11`}
            stroke="#83492d"
            strokeWidth="4"
            fill="none"
          />
        ))}
        <path d="m178 65 7-14 5 6 6-8 3 9 6-1-8 10z" fill="#5e8d42" />
        {/* Side dish */}
        <path d="M209 65q3 30 32 29 29-1 30-30" fill="#b9bd9b" />
        <ellipse cx="240" cy="64" rx="32" ry="14" fill="#faf2cf" />
        <ellipse cx="240" cy="64" rx="26" ry="10" fill="#739344" />
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            d={`m${220 + ((i * 17) % 35)} ${58 + ((i * 7) % 11)}l7 -3`}
            stroke={["#a2b561", "#406a3e", "#db8b41"][i % 3]}
            strokeWidth="4"
            strokeLinecap="round"
          />
        ))}
        {/* Rice in a patterned bowl */}
        <g transform="translate(24 -11)">
          <path d="M26 139q9 45 56 46 47 0 57-46" fill="#ece9cf" />
          <path d="M26 139q9 45 56 46 47 0 57-46" fill="url(#ricebowl)" />
          <ellipse cx="82" cy="138" rx="57" ry="26" fill="#b0bdac" />
          <ellipse cx="82" cy="135" rx="53" ry="25" fill="#fffbe4" />
          {rice}
        </g>
        {/* Soup bowl with tofu, wakame and leek */}
        <path d="M166 128q8 37 47 37 36 0 45-37" fill="#753f2e" />
        <ellipse cx="212" cy="127" rx="47" ry="22" fill="#643e30" />
        <ellipse cx="212" cy="126" rx="42" ry="17" fill="#bf7d39" />
        <path d="m187 122 12-3 6 5-13 4zm29 5 12-3 7 5-14 5z" fill="#f7db9c" />
        <path d="m204 119 4-5 9 2-4 5zm-16 13 8-4 7 4-9 4z" fill="#426342" />
        {[0, 1, 2, 3].map((i) => (
          <ellipse
            key={i}
            cx={204 + i * 8}
            cy={130 - i * 3}
            rx="3"
            ry="1.6"
            stroke="#aac178"
            strokeWidth="2"
            fill="none"
          />
        ))}
        {/* Milk carton */}
        <g transform="translate(15 -6)">
          <path d="m25 35 13-16 24-1 13 16v44l-17 8-32-7z" fill="#e9eee0" />
          <path d="m25 35 32 6 18-7-14-16-22 1z" fill="#fff9df" />
          <path d="m38 19 24-1v-5l-24 1z" fill="#84aca3" />
          <path d="m57 41 18-7v44l-17 8z" fill="#b6d2c4" />
          <path d="m26 49 31 5 1 24-32-5z" fill="#6faba8" />
          <text
            x="28"
            y="65"
            fill="white"
            fontWeight="bold"
            fontSize="10"
            transform="rotate(8 35 62)"
          >
            MILK
          </text>
        </g>
        <path
          d="m126 170 162-9m-157 13 158-10"
          stroke="#76482f"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
