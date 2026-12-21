export default function MedievalBackdrop() {
  return (
    <div className="ok-backdrop" aria-hidden="true">
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
      >
        <defs>
          <linearGradient id="ok-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1c130c" />
            <stop offset="45%" stopColor="#23180f" />
            <stop offset="100%" stopColor="#0d0805" />
          </linearGradient>
          <radialGradient id="ok-torch-left" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#e2a94a" stopOpacity="0.28" />
            <stop offset="45%" stopColor="#b56d2a" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#b56d2a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ok-torch-right" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#c65d3b" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#7d2a1c" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#7d2a1c" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ok-hills" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b130d" />
            <stop offset="100%" stopColor="#070504" />
          </linearGradient>
          <pattern
            id="ok-heraldic-lattice"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M48 4 L92 48 L48 92 L4 48 Z"
              fill="none"
              stroke="rgba(214,169,72,0.07)"
              strokeWidth="1"
            />
            <path
              d="M48 18 L78 48 L48 78 L18 48 Z"
              fill="none"
              stroke="rgba(214,169,72,0.045)"
              strokeWidth="1"
            />
            <path
              d="M48 30 L66 48 L48 66 L30 48 Z"
              fill="rgba(214,169,72,0.035)"
              stroke="rgba(214,169,72,0.06)"
              strokeWidth="1"
            />
            <circle cx="48" cy="48" r="3" fill="rgba(214,169,72,0.08)" />
            <circle cx="0" cy="0" r="2" fill="rgba(214,169,72,0.06)" />
            <circle cx="96" cy="0" r="2" fill="rgba(214,169,72,0.06)" />
            <circle cx="0" cy="96" r="2" fill="rgba(214,169,72,0.06)" />
            <circle cx="96" cy="96" r="2" fill="rgba(214,169,72,0.06)" />
          </pattern>
        </defs>

        <rect width="1440" height="900" fill="url(#ok-sky)" />
        <rect
          width="1440"
          height="900"
          fill="url(#ok-heraldic-lattice)"
          opacity="0.9"
        />
        <circle cx="140" cy="90" r="430" fill="url(#ok-torch-left)" />
        <circle cx="1290" cy="160" r="390" fill="url(#ok-torch-right)" />

        {/* Distant hills and a medieval skyline along the bottom edge */}
        <g opacity="0.9">
          <path
            d="M0 790 C180 720 310 780 470 745 C640 708 760 780 930 742 C1100 704 1240 775 1440 720 L1440 900 L0 900 Z"
            fill="url(#ok-hills)"
          />
          <path
            d="M0 840 C240 790 430 835 640 805 C860 772 1090 828 1440 785 L1440 900 L0 900 Z"
            fill="#070504"
          />
          <g fill="#090605" stroke="rgba(214,169,72,0.10)" strokeWidth="1.2">
            {/* left keep */}
            <rect x="104" y="690" width="84" height="150" />
            <rect x="86" y="666" width="34" height="174" />
            <rect x="172" y="650" width="42" height="190" />
            <path d="M86 666 h8 v-10 h8 v10 h10 v-10 h8 v20 h-34 Z" />
            <path d="M172 650 h8 v-12 h8 v12 h10 v-12 h8 v12 h8 v22 h-42 Z" />
            <path d="M188 620 L193 596 L198 620 Z" />
            <rect x="118" y="726" width="14" height="26" rx="7" />
            <rect x="148" y="742" width="15" height="28" rx="7" />
            {/* center fortress */}
            <rect x="610" y="700" width="220" height="160" />
            <rect x="586" y="660" width="50" height="200" />
            <rect x="804" y="642" width="54" height="218" />
            <rect x="700" y="614" width="62" height="246" />
            <path d="M586 660 h10 v-14 h10 v14 h12 v-14 h10 v34 h-50 Z" />
            <path d="M804 642 h12 v-16 h10 v16 h12 v-16 h10 v16 h10 v36 h-54 Z" />
            <path d="M700 614 h12 v-16 h10 v16 h12 v-16 h10 v16 h8 v40 h-52 Z" />
            <path d="M731 572 L731 548 L748 540 L765 548 L765 572 Z" />
            <path d="M622 724 a15 15 0 0 1 30 0 v136 h-30 Z" />
            <rect x="724" y="690" width="14" height="30" rx="7" />
            <rect x="676" y="754" width="14" height="28" rx="7" />
            <rect x="770" y="754" width="14" height="28" rx="7" />
            {/* right tower */}
            <rect x="1214" y="678" width="72" height="162" />
            <rect x="1196" y="648" width="36" height="192" />
            <rect x="1268" y="664" width="40" height="176" />
            <path d="M1196 648 h12 v-14 h10 v14 h10 v-14 h10 v14 h8 v28 h-36 Z" />
            <path d="M1268 664 h8 v-12 h8 v12 h10 v-12 h8 v12 h8 v20 h-40 Z" />
            <path d="M1226 620 L1238 570 L1250 620 Z" />
            <rect x="1236" y="720" width="14" height="28" rx="7" />
            <rect x="1212" y="752" width="14" height="26" rx="7" />
          </g>
          <g fill="#f3c56e" opacity="0.35">
            <rect x="124" y="738" width="4" height="8" rx="2" />
            <rect x="735" y="700" width="4" height="9" rx="2" />
            <rect x="648" y="766" width="4" height="8" rx="2" />
            <rect x="1242" y="732" width="4" height="8" rx="2" />
          </g>
          {/* faint battle standards */}
          <g stroke="rgba(182,62,48,0.25)" strokeWidth="2" fill="none">
            <path d="M206 590 V650 M206 592 L230 600 L206 610" />
            <path d="M860 600 V654 M860 602 L884 610 L860 620" />
            <path d="M1308 618 V672 M1308 620 L1330 628 L1308 638" />
          </g>
        </g>

        {/* Ornamental corner flourishes */}
        <g
          fill="none"
          stroke="rgba(214,169,72,0.22)"
          strokeWidth="1.4"
          strokeLinecap="round"
        >
          <path d="M28 96 V28 H96 M40 78 V40 H78" />
          <path d="M1412 96 V28 H1344 M1400 78 V40 H1362" />
          <path d="M28 804 V872 H96 M40 822 V860 H78" />
          <path d="M1412 804 V872 H1344 M1400 822 V860 H1362" />
          <path d="M28 448 L40 460 L28 472 L16 460 Z" />
          <path d="M1412 448 L1424 460 L1412 472 L1400 460 Z" />
        </g>
      </svg>
    </div>
  );
}
