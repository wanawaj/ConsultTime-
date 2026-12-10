import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";

/** Local, client-side image cropper. Produces a compact WebP data URL for the existing profile API. */
export default function ImageCropper({ source, kind, onApply, onCancel }) {
  const portrait = kind === "profile";
  const stage = useRef(null);
  const imageRef = useRef(null);
  const dragging = useRef(null);
  const [dimensions, setDimensions] = useState(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stageSize, setStageSize] = useState({ w: portrait ? 320 : 480, h: portrait ? 320 : 152 });
  useEffect(() => {
    if (!stage.current) return;
    const update = () => {
      const bounds = stage.current?.getBoundingClientRect();
      if (bounds?.width) setStageSize({ w: bounds.width, h: bounds.height });
    };
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(stage.current);
    return () => observer?.disconnect();
  }, [portrait]);
  useEffect(() => {setZoom(1);setOffset({x:0,y:0});setError("");},[source,kind]);
  useEffect(() => {
    const key = (e) => { if(e.key === "Escape") onCancel(); };
    window.addEventListener("keydown",key);
    return () => window.removeEventListener("keydown",key);
  },[onCancel]);
  const baseScale = dimensions ? Math.max(stageSize.w / dimensions.w, stageSize.h / dimensions.h) : 1;
  const drawnW = dimensions ? dimensions.w * baseScale * zoom : 0;
  const drawnH = dimensions ? dimensions.h * baseScale * zoom : 0;
  const limitX = Math.max(0, (drawnW - stageSize.w) / 2), limitY = Math.max(0,(drawnH - stageSize.h)/2);
  const clamp = (next) => ({ x: Math.max(-limitX,Math.min(limitX,next.x)), y: Math.max(-limitY,Math.min(limitY,next.y)) });
  const pan = clamp(offset);
  async function applyCrop() {
    if (!dimensions || !imageRef.current) return;
    setBusy(true);setError("");
    try {
      const outputWidth = portrait ? 320 : 1200, outputHeight = portrait ? 320 : 380;
      const target = document.createElement("canvas");
      target.width = outputWidth; target.height = outputHeight;
      const ctx=target.getContext("2d");
      if (!ctx) throw new Error("Image cropping is unsupported in this browser.");
      const factor=outputWidth/stageSize.w;
      ctx.drawImage(imageRef.current,(stageSize.w-drawnW)/2*factor+pan.x*factor,(stageSize.h-drawnH)/2*factor+pan.y*factor,drawnW*factor,drawnH*factor);
      const charLimit=portrait?98000:165000;
      let result="";
      for(const quality of [.82,.7,.55,.4,.28,.18]){
        result=target.toDataURL("image/webp",quality);
        if(result.length <= charLimit) break;
      }
      if(result.length>charLimit) throw new Error("This crop is too detailed. Try a different photo.");
      onApply(result);
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  }
  return <div className="csd-v34-crop-scrim" role="presentation" onMouseDown={e=>{if(e.currentTarget===e.target)onCancel();}}>
    <section className="csd-v34-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="ct-crop-title">
      <header><div><h2 id="ct-crop-title">Crop {portrait?"profile photo":"cover photo"}</h2><p>Drag to reposition. Adjust zoom to frame the photo.</p></div><button type="button" onClick={onCancel} aria-label="Close crop editor"><Icon name="close" size={20}/></button></header>
      <div ref={stage} className={`csd-v34-crop-stage ${portrait?"is-profile":"is-cover"}`}
        onPointerDown={e=>{if(!dimensions)return;e.currentTarget.setPointerCapture(e.pointerId);dragging.current={x:e.clientX,y:e.clientY,pan};}}
        onPointerMove={e=>{if(!dragging.current)return;setOffset(clamp({x:dragging.current.pan.x+e.clientX-dragging.current.x,y:dragging.current.pan.y+e.clientY-dragging.current.y}));}}
        onPointerUp={()=>{dragging.current=null;}} onPointerCancel={()=>{dragging.current=null;}}>
        <img ref={imageRef} draggable={false} src={source} alt="Crop preview" onLoad={e=>setDimensions({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})}
          style={dimensions?{width:drawnW,height:drawnH,left:`calc(50% + ${pan.x}px)`,top:`calc(50% + ${pan.y}px)`,transform:"translate(-50%, -50%)"}:undefined}/>
        <div className="csd-v34-crop-guide" aria-hidden="true"/>
      </div>
      <label className="csd-v34-crop-zoom">Zoom <input type="range" min="1" max="3.5" step="0.02" value={zoom} onChange={e=>{setZoom(Number(e.target.value));setOffset({x:0,y:0});}}/><span>{Math.round(zoom*100)}%</span></label>
      {error && <p role="alert" className="csd-v34-crop-error">{error}</p>}
      <footer><button type="button" onClick={onCancel}>Cancel</button><button type="button" onClick={applyCrop} disabled={busy || !dimensions}>{busy?"Applying…":"Apply crop"}</button></footer>
    </section>
  </div>;
}
