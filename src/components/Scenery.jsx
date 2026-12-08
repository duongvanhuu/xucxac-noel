import { useMemo } from "react";
import config from "../config.js";
import { buildGarland, buildPineTree, buildWreath, HILL_FRONT_PATH } from "../lib/pine.js";
import { useWindowWidth } from "../lib/hooks.js";
import { GIFTS, SNOWMAN } from "../lib/art.js";

const html = (markup) => ({ __html: markup });

/* Dây thông có đèn chạy ngang phía trên */
export function Garland() {
  const width = useWindowWidth();
  const { height, base, lights } = useMemo(() => buildGarland(width), [width]);
  const box = { width, height, viewBox: `0 0 ${width} ${height}` };
  return (
    <div className="garland" style={{ height }} aria-hidden="true">
      <svg {...box} dangerouslySetInnerHTML={html(base)} />
      <svg {...box} dangerouslySetInnerHTML={html(lights)} />
    </div>
  );
}

/* Vòng nguyệt quế ôm quanh vòng quay */
export function Wreath() {
  const { base, lights } = useMemo(() => buildWreath(), []);
  return (
    <div className="wreath" aria-hidden="true">
      <svg viewBox="-215 -215 430 430" dangerouslySetInnerHTML={html(base)} />
      <svg viewBox="-215 -215 430 430" dangerouslySetInnerHTML={html(lights)} />
    </div>
  );
}

/* Cây thông lá kim; lớp đèn tách riêng để nhấp nháy không vẽ lại cả cây */
export function PineTree({ className = "", seed = 1, decorated = false, snow = 0.3 }) {
  const { base, lights } = useMemo(() => buildPineTree({ seed, decorated, snow }), [seed, decorated, snow]);
  return (
    <div className={`tree ${className}`}>
      <svg viewBox="0 0 300 420" dangerouslySetInnerHTML={html(base)} />
      {lights && <svg viewBox="0 0 300 420" dangerouslySetInnerHTML={html(lights)} />}
    </div>
  );
}

/* Cảnh tuyết phía dưới: đồi tuyết, rừng thông, người tuyết, hộp quà */
export function Ground() {
  return (
    <div className="ground" aria-hidden="true">
      <svg className="hill hill-back" viewBox="0 0 1440 120" preserveAspectRatio="none">
        <path d="M0 58 C 160 16 320 70 520 44 S 880 6 1080 44 S 1340 60 1440 28 V120 H0Z" opacity=".88" />
      </svg>

      <PineTree className="tree--l2" seed={11} snow={0.42} />
      <PineTree className="tree--r2" seed={29} snow={0.42} />
      <PineTree className="tree--r1" seed={5} snow={0.36} />
      {config.treeImage ? (
        <img className="tree tree--main tree-img" src={config.treeImage} alt="" />
      ) : (
        <PineTree className="tree--main" seed={3} decorated snow={0.22} />
      )}

      <svg className="hill hill-front" viewBox="0 0 1440 120" preserveAspectRatio="none">
        <path d={HILL_FRONT_PATH} fill="#ffffff" />
      </svg>

      <svg className="deco deco-snowman" viewBox="0 0 130 175" dangerouslySetInnerHTML={html(SNOWMAN)} />
      <svg className="deco deco-gifts" viewBox="0 0 260 180" dangerouslySetInnerHTML={html(GIFTS)} />
    </div>
  );
}
