import { Atom, Function as FunctionIcon } from "@phosphor-icons/react";
import { geometryIcon } from "@/lib/library";
import type { Material } from "@/lib/types";
import styles from "./library.module.css";

const blue = "#183bbc",
  ink = "#18213d",
  yellow = "#ffe968";

export function MaterialIcon({
  item,
  fileName,
}: {
  item: Material;
  fileName: string;
}) {
  const shape = geometryIcon(item.title, fileName);
  const Fallback = item.subject === "Физика" ? Atom : FunctionIcon;
  return (
    <span className={styles.art} data-shape={shape} aria-hidden="true">
      {!shape ? (
        <Fallback weight="duotone" size={76} />
      ) : (
        <svg
          viewBox="0 0 180 140"
          fill="none"
          stroke={blue}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {shape === "planimetry" && (
            <>
              <circle cx="90" cy="70" r="52" fill="#faf9f5" />
              <path d="M40 84 96 18.35 134 97.7Z" fill="#b9d7f2" />
              <path d="M40 84 55 66.4 Q65 74 63 87.35Z" fill={yellow} />
              <path
                d="M96 18.35 85.5 90.65"
                strokeDasharray="4 5"
                strokeWidth="1.6"
              />
              <path d="m86.8 81.75 9 1.31-1.3 8.9" strokeWidth="1.6" />
              {[
                [40, 84],
                [96, 18.35],
                [134, 97.7],
              ].map(([x, y]) => (
                <circle
                  key={x}
                  cx={x}
                  cy={y}
                  r="4.3"
                  fill={ink}
                  stroke="none"
                />
              ))}
            </>
          )}
          {shape === "stereometry" && (
            <g stroke={ink}>
              <path d="m90 12 51 28v60l-51 28-51-28V40Z" fill="#faf9f5" />
              <path d="m39 40 51 28 51-28-51-28Z" fill="#b9d7f2" />
              <path d="m90 68 51-28v60l-51 28Z" fill={blue} />
              <path
                d="M90 12v60l-51 28m51-28 51 28"
                strokeDasharray="4 5"
                strokeWidth="1.8"
              />
              <path d="M39 40 141 40 90 128Z" fill={yellow} fillOpacity=".87" />
              <path d="M90 68v60M39 40l51 28 51-28" />
            </g>
          )}
          {shape === "vectors" && (
            <g stroke={ink}>
              <path d="M26 112H159M44 127V12" strokeWidth="1.6" />
              <path d="m153 108 6 4-6 4M40 18l4-6 4 6" strokeWidth="1.6" />
              <path
                d="M44 112 56 52 140 28 128 88Z"
                fill={yellow}
                fillOpacity=".69"
                stroke="none"
              />
              <path
                d="M56 52 140 28 128 88"
                strokeDasharray="4 5"
                strokeWidth="1.8"
              />
              <path
                d="M44 112 56 52m-9 10 9-10 4 13M44 112 128 88m-13-3 13 3-9 10"
                strokeWidth="3.6"
              />
              <path
                d="M44 112 140 28m-18 4 18-4-6 17"
                stroke={blue}
                strokeWidth="5"
              />
              <circle cx="44" cy="112" r="4.8" fill={ink} stroke="none" />
            </g>
          )}
        </svg>
      )}
    </span>
  );
}
