import { useEffect, useState } from "react";
import { api, type ProxyState } from "../api";
import { useStore } from "../store";

const MODES = [
  ["off", "直连"],
  ["custom", "自定义代理"],
  ["system", "跟随系统"],
] as const;

export default function ProxySettings({ onBack }: { onBack: () => void }) {
  const { toast } = useStore();
  const [state, setState] = useState<ProxyState | null>(null);
  const [mode, setMode] = useState("off");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [probe, setProbe] = useState("");

  useEffect(() => {
    api.proxyState().then((next) => {
      setState(next);
      setMode(next.mode);
      setUrl(next.url || "");
    }).catch((error) => toast((error as Error).message || "读取代理失败", "info"));
  }, [toast]);

  const save = async () => {
    setBusy(true);
    try {
      const next = await api.proxySet(mode, mode === "custom" ? url.trim() : "");
      setState(next);
      window.dispatchEvent(new Event("hg:proxy-changed"));
      toast(mode === "off" ? "已改为直连" : "代理已切换，客户端已重建", "ok");
    } catch (error) {
      toast((error as Error).message || "保存代理失败", "info");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setProbe("");
    try {
      const result = await api.proxyTest(mode, mode === "custom" ? url.trim() : "");
      setProbe(result.ok ? `当前线路可通（${result.ms} ms）` : (result.error || "检测未通过"));
    } catch (error) {
      setProbe((error as Error).message || "检测失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="absolute inset-0 bg-bg z-30 flex flex-col">
      <div className="shrink-0 flex items-center gap-2 px-3 py-3 bg-s1" style={{ paddingTop: "calc(var(--sat, 0px) + 8px)" }}>
        <button onClick={onBack} className="text-[13px] text-primary pressable">返回</button>
        <span className="text-[15px] font-bold text-on">代理</span>
      </div>
      <div className="flex-1 scroll-y px-4 py-4 space-y-3">
        <p className="text-[12px] text-mut leading-relaxed">{state?.note || "安卓不会读取系统或 Wi-Fi 代理。"}</p>
        <div className="rounded-(--r-md) bg-s2 overflow-hidden">
          {MODES.map(([id, label]) => (
            <button key={id} onClick={() => setMode(id)} className="w-full flex items-center justify-between px-3.5 py-3 text-left pressable">
              <span className="text-[13px] text-on">{label}</span>
              <span className={`w-4 h-4 rounded-full border ${mode === id ? "bg-primary border-primary" : "border-s4"}`} />
            </button>
          ))}
        </div>
        {mode === "custom" && (
          <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="http://、https:// 或 socks5://主机:端口"
            className="w-full h-11 px-3 rounded-(--r-md) bg-s2 text-[13px] text-on outline-none" autoCapitalize="off" autoCorrect="off" />
        )}
        {mode === "system" && <p className="text-[11.5px] text-dim leading-relaxed">手机上的 Wi-Fi 代理不会被采用。桌面可以读取系统代理；也可以用环境变量 HGHUB_PROXY。</p>}
        {mode === "custom" && <p className="text-[11.5px] text-dim leading-relaxed">手机上的 127.0.0.1 是手机自己。代理账号和密码只保存在本机，日志里会打码。</p>}
        <div className="flex gap-2">
          <button disabled={busy} onClick={save} className="flex-1 h-10 rounded-(--r-ctl) bg-primary text-on-primary text-[13px] pressable disabled:opacity-60">保存并重建</button>
          <button disabled={busy} onClick={test} className="flex-1 h-10 rounded-(--r-ctl) bg-s3 text-on text-[13px] pressable disabled:opacity-60">检测</button>
        </div>
        {probe && <p className="text-[12px] text-on/80">{probe}</p>}
      </div>
    </div>
  );
}
