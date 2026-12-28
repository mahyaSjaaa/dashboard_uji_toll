"use client";
import { useEffect, useState } from "react";
import { rpc } from "./supabase";

const namaRun = (r) => r.nama || `Run ${r.nomor}`;
const angka = (v, d, satuan) => (v == null ? "-" : `${Number(v).toFixed(d)} ${satuan}`);
const baris = (r) =>
  Array.from({ length: Math.max(r.gerbang?.length || 0, r.kendaraan?.length || 0) }, (_, i) => [
    r.kendaraan?.[i] ?? "", r.gerbang?.[i] ?? "", r.jam, r.tanggal,
  ]);

function unduh(r) {
  const isi = [["kendaraan", "gerbang", "waktu", "tanggal"], ...baris(r)].map((b) => b.join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([isi], { type: "text/csv" }));
  a.download = `${namaRun(r).replace(/[^\w\- ]+/g, "_")}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function DaftarRun({ vid }) {
  const [runs, setRuns] = useState(null);
  const [buka, setBuka] = useState(null);
  const [edit, setEdit] = useState(null); // { id, nama }
  const [error, setError] = useState("");

  async function muat() {
    try {
      setRuns(await rpc("daftar_run", { p_vid: vid }));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    muat();
    const t = setInterval(muat, 5000);
    return () => clearInterval(t);
  }, [vid]);

  async function simpan(e) {
    e.preventDefault();
    try {
      const h = await rpc("ubah_nama_run", { p_vid: vid, p_session: edit.id, p_nama: edit.nama });
      if (h.status !== "SUCCESS") throw new Error("Nama gagal disimpan.");
      setEdit(null);
      await muat();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="panel gulir">
      <h2>Data RSSI per run</h2>
      {error && <p className="GAGAL">{error}</p>}
      {runs?.length === 0 && <p>Belum ada run. Jalankan program gate dan kendaraan.</p>}
      {runs?.map((r) => (
        <article key={r.session_id}>
          {edit?.id === r.session_id ? (
            <form className="aksi" onSubmit={simpan}>
              <input autoFocus maxLength={60} aria-label="Nama run" value={edit.nama}
                onChange={(e) => setEdit({ ...edit, nama: e.target.value })} />
              <button className="utama">Simpan</button>
              <button type="button" onClick={() => setEdit(null)}>Batal</button>
            </form>
          ) : (
            <div className="run">
              <button className="ringkas" aria-expanded={buka === r.session_id}
                onClick={() => setBuka(buka === r.session_id ? null : r.session_id)}>
                <span><b>{namaRun(r)}</b><small className={r.status}>{r.tanggal} {r.jam}</small></span>
                <span><small>CPU usage</small>{angka(r.cpu_usage, 2, "%")}</span>
                <span><small>Estimasi daya</small>{angka(r.power_w, 4, "W")}</span>
                <span><small>Waktu komputasi</small>{angka(r.waktu_s, 1, "s")}</span>
              </button>
              <button onClick={() => setEdit({ id: r.session_id, nama: namaRun(r) })}>Edit nama</button>
            </div>
          )}
          {buka === r.session_id && (
            <div className="detail">
              <div className="aksi">
                <small>CPU time {angka(r.cpu_s, 3, "s")}</small>
                <button className="utama" onClick={() => unduh(r)}>Unduh CSV</button>
              </div>
              <table>
                <thead><tr><th>Ronde</th><th>Kendaraan (dBm)</th><th>Gerbang (dBm)</th></tr></thead>
                <tbody>
                  {baris(r).map((b, i) => (
                    <tr key={i}><td>{i + 1}</td><td>{b[0]}</td><td>{b[1]}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
