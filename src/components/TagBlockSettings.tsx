import { useState } from "react";
import { useContentPreferences } from "../contentPreferences";

export default function TagBlockSettings({ onBack }: { onBack: () => void }) {
  const prefs = useContentPreferences();
  const [draft, setDraft] = useState("");
  return (
    <div className="absolute inset-0 bg-bg z-30 flex flex-col">
      <div className="shrink-0 flex items-center gap-2 px-3 py-3 bg-s1" style={{ paddingTop: "calc(var(--sat, 0px) + 8px)" }}>
        <button onClick={onBack} className="text-[13px] text-primary pressable">返回</button>
        <span className="text-[15px] font-bold text-on">屏蔽标签</span>
      </div>
      <div className="flex-1 scroll-y px-4 py-4 space-y-3">
        <p className="text-[12px] text-mut leading-relaxed">只在这台设备上隐藏带这些标签的片子。不改变服务器内容，也不等于获得播放权限。</p>
        <div className="flex gap-2">
          <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="输入要屏蔽的标签"
            className="flex-1 h-11 px-3 rounded-(--r-md) bg-s2 text-[13px] text-on outline-none" />
          <button onClick={() => { prefs.blockTags([draft]); setDraft(""); }} className="px-3 h-11 rounded-(--r-ctl) bg-primary text-on-primary text-[13px] pressable">添加</button>
        </div>
        <button onClick={() => prefs.setPaused(!prefs.paused)} className="w-full text-left px-3.5 py-3 rounded-(--r-md) bg-s2 text-[13px] text-on pressable">
          {prefs.paused ? "屏蔽已暂停，点按恢复" : "屏蔽生效中，点按暂停"}
        </button>
        <button onClick={() => prefs.setHideUntagged(!prefs.hideUntagged)} className="w-full text-left px-3.5 py-3 rounded-(--r-md) bg-s2 text-[13px] text-on pressable">
          {prefs.hideUntagged ? "没有标签的片子已隐藏" : "没有标签的片子仍会显示"}
        </button>
        <div className="flex flex-wrap gap-2">
          {prefs.blockedTags.map((tag) => (
            <button key={tag} onClick={() => prefs.unblockTag(tag)} className="px-3 h-8 rounded-(--r-ctl) bg-s3 text-[12px] text-on pressable">{tag} ×</button>
          ))}
        </div>
        {prefs.blockedTags.length > 0 && <button onClick={prefs.clearBlockedTags} className="text-[12px] text-dim pressable">清空全部</button>}
      </div>
    </div>
  );
}
