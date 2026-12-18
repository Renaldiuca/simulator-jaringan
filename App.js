import React, { useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { subnetInfo, ping } from './src/netlogic';
import { api, setToken } from './src/api';

let nid = 1;
const buat = (type) => {
  const id = nid++, b = { id, type, name: `${type}${id}` };
  const nic = () => ({ ip: '', mask: '255.255.255.0' });
  if (type === 'Switch') return { ...b, nics: [] };
  if (type === 'Router') return { ...b, nics: [nic(), nic()] };
  return { ...b, nics: [nic()], gateway: '' };
};

const Btn = ({ t, onPress, kecil, gelap }) => (
  <TouchableOpacity onPress={onPress} style={[s.btn, kecil && s.kecil, gelap && s.gelap]}>
    <Text style={[s.btnT, gelap && { color: C.teks }]}>{t}</Text>
  </TouchableOpacity>
);
const Isi = ({ v, set, ph, lebar }) => (
  <TextInput value={v} onChangeText={set} placeholder={ph} placeholderTextColor="#6b7a8c"
    autoCapitalize="none" style={[s.input, lebar && { flex: 1 }]} />
);

export default function App() {
  const [tab, setTab] = useState('Belajar');
  const [devices, setDevices] = useState([]);
  const [links, setLinks] = useState([]);
  const [sel, setSel] = useState([]);
  const [log, setLog] = useState([]);
  const [ip, setIp] = useState('192.168.1.77');
  const [pre, setPre] = useState('26');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [masuk, setMasuk] = useState(false);
  const [daftar, setDaftar] = useState([]);

  const ubah = (id, patch) => setDevices((d) => d.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const ubahNic = (id, i, patch) => setDevices((d) => d.map((x) => x.id !== id ? x
    : { ...x, nics: x.nics.map((n, k) => (k === i ? { ...n, ...patch } : n)) }));
  const hapus = (id) => {
    setDevices((d) => d.filter((x) => x.id !== id));
    setLinks((l) => l.filter(([a, b]) => a !== id && b !== id));
    setSel((x) => x.filter((i) => i !== id));
  };
  const pilih = (id) => setSel((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id].slice(-2)));
  const nama = (id) => devices.find((d) => d.id === id)?.name;

  const hubungkan = () => {
    if (sel.length !== 2) return Alert.alert('Pilih 2 perangkat', 'Ketuk dua kartu perangkat terlebih dahulu.');
    if (links.some(([a, b]) => (a === sel[0] && b === sel[1]) || (a === sel[1] && b === sel[0]))) return;
    setLinks([...links, [sel[0], sel[1]]]);
  };
  const jalankanPing = () => {
    if (sel.length !== 2) return Alert.alert('Pilih 2 perangkat', 'Perangkat pertama = sumber, kedua = tujuan.');
    setLog(ping(devices, links, sel[0], sel[1]).lines);
  };

  const akun = async (jenis) => {
    try { const r = await api(`/auth/${jenis}`, 'POST', { email, password: pw }); setToken(r.token); setMasuk(true); }
    catch (e) { Alert.alert('Gagal', e.message); }
  };
  const simpan = async () => {
    try { await api('/projects', 'POST', { nama: `Proyek ${new Date().toLocaleString()}`, data: { devices, links } }); Alert.alert('Tersimpan'); }
    catch (e) { Alert.alert('Gagal', e.message); }
  };
  const muatDaftar = async () => { try { setDaftar(await api('/projects')); } catch (e) { Alert.alert('Gagal', e.message); } };
  const muat = (p) => {
    const d = p.data.devices || [];
    nid = Math.max(0, ...d.map((x) => x.id)) + 1;
    setDevices(d); setLinks(p.data.links || []); setSel([]); setLog([]); setTab('Simulator');
  };

  const info = subnetInfo(ip, pre);

  return (
    <SafeAreaView style={s.root}>
      <View style={s.tabs}>
        {['Belajar', 'Simulator', 'Subnet', 'Akun'].map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={[s.tab, tab === t && s.tabAktif]}>
            <Text style={[s.tabT, tab === t && { color: C.aksen }]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        {tab === 'Belajar' && (
          <View>
            <Text style={s.h1}>Dasar konfigurasi jaringan</Text>
            {[['Alamat IP dan subnet mask', 'IP mengenali perangkat, mask menentukan batas satu jaringan. Dua perangkat dapat saling ping langsung hanya jika berada di jaringan yang sama.'],
              ['Switch dan router', 'Switch menghubungkan perangkat dalam satu jaringan. Router menghubungkan dua jaringan yang berbeda dan memiliki satu IP di setiap jaringan itu.'],
              ['Default gateway', 'Alamat router yang dituju PC saat tujuan ada di jaringan lain. Atur gateway di PC pengirim dan PC tujuan.'],
              ['Latihan', 'Buka tab Simulator: buat 2 PC dan 1 switch, beri IP 192.168.1.10 dan 192.168.1.11, hubungkan, lalu ping. Lanjutkan dengan dua jaringan yang dihubungkan router.']].map(([j, i]) => (
              <View key={j} style={s.kartu}><Text style={s.h2}>{j}</Text><Text style={s.teks}>{i}</Text></View>))}
          </View>
        )}

        {tab === 'Simulator' && (
          <View>
            <View style={s.baris}>
              {['PC', 'Switch', 'Router'].map((t) => <Btn key={t} t={`+ ${t}`} onPress={() => setDevices([...devices, buat(t)])} />)}
            </View>
            <Text style={s.kecilT}>Ketuk kartu untuk memilih 2 perangkat, lalu Hubungkan atau Ping.</Text>
            {devices.length === 0 && <Text style={s.teks}>Kanvas kosong. Tambahkan perangkat dari tombol di atas.</Text>}
            {devices.map((d) => (
              <TouchableOpacity key={d.id} onPress={() => pilih(d.id)} style={[s.kartu, sel.includes(d.id) && s.dipilih]}>
                <View style={s.baris}>
                  <Text style={[s.h2, { flex: 1 }]}>{d.type}: {d.name}{sel[0] === d.id ? ' (sumber)' : sel[1] === d.id ? ' (tujuan)' : ''}</Text>
                  <Btn kecil gelap t="Hapus" onPress={() => hapus(d.id)} />
                </View>
                <Isi v={d.name} set={(v) => ubah(d.id, { name: v })} ph="Nama" />
                {d.nics.map((n, i) => (
                  <View key={i} style={s.baris}>
                    <Isi lebar v={n.ip} set={(v) => ubahNic(d.id, i, { ip: v })} ph={d.type === 'Router' ? `IP port ${i + 1}` : 'IP'} />
                    <Isi lebar v={n.mask} set={(v) => ubahNic(d.id, i, { mask: v })} ph="Mask" />
                  </View>
                ))}
                {d.type === 'PC' && <Isi v={d.gateway} set={(v) => ubah(d.id, { gateway: v })} ph="Default gateway" />}
              </TouchableOpacity>
            ))}
            <View style={s.baris}><Btn t="Hubungkan" onPress={hubungkan} /><Btn t="Ping" onPress={jalankanPing} /></View>
            {links.map(([a, b], i) => (
              <View key={i} style={s.baris}>
                <Text style={[s.teks, { flex: 1 }]}>{nama(a)} — {nama(b)}</Text>
                <Btn kecil gelap t="Lepas" onPress={() => setLinks(links.filter((_, k) => k !== i))} />
              </View>
            ))}
            {log.length > 0 && <View style={s.konsol}>{log.map((l, i) => <Text key={i} style={s.mono}>{l}</Text>)}</View>}
            <View style={s.baris}>
              <Btn gelap t="Simpan ke akun" onPress={simpan} />
              <Btn gelap t="Kosongkan" onPress={() => { setDevices([]); setLinks([]); setSel([]); setLog([]); }} />
            </View>
          </View>
        )}

        {tab === 'Subnet' && (
          <View>
            <Text style={s.h1}>Kalkulator subnet</Text>
            <View style={s.baris}><Isi lebar v={ip} set={setIp} ph="IP, mis. 192.168.1.77" /><Isi v={pre} set={setPre} ph="/26" /></View>
            {info ? (
              <View style={s.konsol}>
                {[['Network', info.network], ['Broadcast', info.broadcast], ['Subnet mask', info.mask],
                  ['Host pertama', info.first], ['Host terakhir', info.last], ['Jumlah host', String(info.hosts)]].map(([k, v]) => (
                  <Text key={k} style={s.mono}>{k.padEnd(14)}{v}</Text>))}
              </View>
            ) : <Text style={s.teks}>IP atau prefix belum valid.</Text>}
          </View>
        )}

        {tab === 'Akun' && (
          <View>
            <Text style={s.h1}>Akun (opsional)</Text>
            <Text style={s.teks}>Masuk hanya untuk menyimpan proyek ke server. Simulator tetap bisa dipakai tanpa akun.</Text>
            {!masuk ? (
              <View>
                <Isi v={email} set={setEmail} ph="Email" />
                <Isi v={pw} set={setPw} ph="Password (min. 6 karakter)" />
                <View style={s.baris}><Btn t="Masuk" onPress={() => akun('login')} /><Btn gelap t="Daftar" onPress={() => akun('register')} /></View>
              </View>
            ) : (
              <View>
                <Btn t="Muat daftar proyek" onPress={muatDaftar} />
                {daftar.map((p) => (
                  <View key={p.id} style={[s.kartu, s.baris]}>
                    <Text style={[s.teks, { flex: 1 }]}>{p.nama}</Text>
                    <Btn kecil t="Buka" onPress={() => muat(p)} />
                    <Btn kecil gelap t="Hapus" onPress={async () => { await api(`/projects/${p.id}`, 'DELETE'); muatDaftar(); }} />
                  </View>))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const C = { bg: '#0f1b2d', kartu: '#172840', garis: '#2a4263', teks: '#dbe6f3', aksen: '#f2b441' };
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: 28 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.garis },
  tab: { flex: 1, padding: 14, alignItems: 'center' },
  tabAktif: { borderBottomWidth: 2, borderColor: C.aksen },
  tabT: { color: '#8fa3bb', fontWeight: '600' },
  h1: { color: C.teks, fontSize: 22, fontWeight: '700', marginBottom: 12 },
  h2: { color: C.teks, fontSize: 15, fontWeight: '700' },
  teks: { color: '#b8c8da', lineHeight: 21, marginVertical: 4 },
  kecilT: { color: '#8fa3bb', fontSize: 12, marginVertical: 8 },
  kartu: { backgroundColor: C.kartu, borderRadius: 8, borderWidth: 1, borderColor: C.garis, padding: 12, marginVertical: 6 },
  dipilih: { borderColor: C.aksen },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4, flexWrap: 'wrap' },
  input: { backgroundColor: C.bg, color: C.teks, borderWidth: 1, borderColor: C.garis, borderRadius: 6, padding: 8, marginVertical: 3, minWidth: 70 },
  btn: { backgroundColor: C.aksen, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 6 },
  kecil: { paddingVertical: 5, paddingHorizontal: 10 },
  gelap: { backgroundColor: C.garis },
  btnT: { color: '#1b1403', fontWeight: '700' },
  konsol: { backgroundColor: '#08111f', borderRadius: 8, padding: 12, marginVertical: 10 },
  mono: { color: '#7fe3a4', fontFamily: 'monospace', fontSize: 13, lineHeight: 20 },
});
