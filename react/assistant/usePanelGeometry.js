import { useLayoutEffect, useRef, useState } from 'react';

const defaultWidth = 730;
const minimumWidth = 320;
const minimumHeight = 240;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
function bounds() {
    const edge = innerWidth <= 540 ? 12 : 24;
    const bottom = innerHeight - edge;
    const headerBottom = document.querySelector('.top-navbar')?.getBoundingClientRect().bottom || 0;
    return { left: edge, top: Math.min(headerBottom + edge, bottom - 1), right: innerWidth - edge, bottom };
}
function limits(b) {
    const maxWidth = Math.max(1, b.right - b.left);
    const maxHeight = Math.max(1, b.bottom - b.top);
    return { maxWidth, maxHeight, minWidth: Math.min(minimumWidth, maxWidth), minHeight: Math.min(minimumHeight, maxHeight) };
}
function fit(rect, b) {
    const { minWidth, maxWidth, minHeight, maxHeight } = limits(b);
    const width = clamp(rect.width, minWidth, maxWidth);
    const height = clamp(rect.height, minHeight, maxHeight);
    return { width, height, left: clamp(rect.left, b.left, b.right - width), top: clamp(rect.top, b.top, b.bottom - height) };
}
function resize(rect, edge, dx, dy, area) {
    const { minWidth, minHeight } = limits(area);
    let { left, top, width, height } = rect;
    if (edge.includes('w')) {
        const right = left + width;
        left = clamp(left + dx, area.left, right - minWidth);
        width = right - left;
    } else if (edge.includes('e')) {
        width = clamp(width + dx, minWidth, area.right - left);
    }
    if (edge.includes('n')) {
        const bottom = top + height;
        top = clamp(top + dy, area.top, bottom - minHeight);
        height = bottom - top;
    } else if (edge.includes('s')) {
        height = clamp(height + dy, minHeight, area.bottom - top);
    }
    return { left, top, width, height };
}
export function usePanelGeometry(open) {
    const [area, setArea] = useState(bounds);
    const [custom, setCustom] = useState(null);
    const [full, setFull] = useState(false);
    const [moving,setMoving] = useState(false);
    const gesture = useRef(null);
    useLayoutEffect(() => {
        if (!open) { setMoving(false); return; }
        const update = () => setArea(bounds());
        update();
        const observer = new ResizeObserver(update);
        const header = document.querySelector('.top-navbar');
        if (header) observer.observe(header);
        window.addEventListener('resize',update);
        return () => { observer.disconnect(); window.removeEventListener('resize',update); gesture.current=null; };
    },[open]);
    const rect = fit(custom || { width: defaultWidth, height: area.bottom - area.top, left: area.right - defaultWidth, top: area.top }, area);
    function start(e,edge) {
        if (full || gesture.current || e.button!==0 || e.target.closest('button')) return;
        e.preventDefault();
        gesture.current={edge,rect,x:e.clientX,y:e.clientY,id:e.pointerId};
        e.currentTarget.setPointerCapture(e.pointerId);
        setMoving(true);
    }
    function move(e) {
        const g=gesture.current;
        if (!g || e.pointerId!==g.id) return;
        const r=fit(g.rect,area), dx=e.clientX-g.x, dy=e.clientY-g.y;
        setCustom(g.edge==='move'
            ? fit({...r,left:r.left+dx,top:r.top+dy},area)
            : resize(r,g.edge,dx,dy,area));
    }
    function end(e) {
        if (gesture.current?.id !== e.pointerId) return;
        gesture.current=null;
        setMoving(false);
    }
    function compact() {
        if(custom) {setCustom(null);return;}
        const height=Math.min(rect.height,Math.max(minimumHeight,Math.round(rect.height/2)));
        setCustom({...rect,height,top:rect.top+rect.height-height});
    }
    return {style:full?{left:0,top:0,width:'100%',height:'100%'}:rect,full,custom,moving,
        compact,toggleFull:()=>setFull(v=>!v),start,events:{onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end}};
}
