import { Img } from "remotion";
import { PANE_TEXT_COLOR } from "../TopLanguages/Pane";

export const Title: React.FC<{
  readonly login: string;
  readonly displayName?: string;
  readonly avatarUrl?: string;
}> = ({ login, displayName, avatarUrl }) => {
  return (
    <div
      style={{
        fontSize: 40,
        fontFamily: "Mona Sans",
        fontWeight: "bold",
        color: PANE_TEXT_COLOR,
        textAlign: "center",
        width: "100%",
        borderBottom: `1px solid rgb(183, 171, 239)`,
        paddingBottom: 26,
        paddingTop: 26,
        flexDirection: "row",
        display: "flex",
        gap: 20,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Img
        src={avatarUrl || `https://github.com/${login}.png`}
        style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          boxShadow: "0 4px 16px 8px rgba(0,0,0,0.1)",
        }}
      />
      <div style={{ textAlign: "left", lineHeight: 1.1 }}>
        <div>{displayName || login}</div>
        {displayName && displayName !== login ? (
          <div style={{ fontSize: 22, opacity: 0.72, fontWeight: 600 }}>
            @{login}
          </div>
        ) : null}
      </div>
    </div>
  );
};
