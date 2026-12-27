/** Shop facts from the Instagram bio, plus demo content shared by all versions. */
export const SHOP = {
  name: 'Nathan Gold Silver',
  area: 'Gianyar, Bali',
  whatsapp: '0877-9879-9998',
  instagram: 'https://www.instagram.com/nathan_goldsilver/',
  /** Not known yet: ask the client. */
  address: 'Alamat lengkap menyusul',
  hours: 'Jam buka menyusul',
}
export const waLink = (message: string) => 'https://wa.me/6287798799998?text=' + encodeURIComponent(message)

/** Invented. Always show the word "Contoh" near these. */
export const TESTIMONIALS = [
  { name: 'Pelanggan A', context: 'Jual Antam 10 gram', text: 'Harganya sama persis dengan yang saya cek di HP sebelum berangkat. Ditimbang di depan saya, langsung ditransfer.' },
  { name: 'Pelanggan B', context: 'Beli UBS 2 gram', text: 'Awalnya cuma tanya-tanya di WhatsApp. Dijelasin pelan-pelan bedanya tiap merek, enggak dipaksa beli.' },
  { name: 'Pelanggan C', context: 'Jual kalung 17K', text: 'Suratnya sudah hilang, ternyata tetap bisa dicek kadarnya. Dapat hitungannya jelas per gram.' },
  { name: 'Pelanggan D', context: 'Nabung tiap bulan', text: 'Tiap gajian beli satu gram. Enak karena semuanya kelihatan di portofolio, jadi semangat nerusin.' },
]
export const FAQ = [
  { q: 'Bagaimana cara jual emas ke Nathan?', a: 'Cek perkiraan harganya di halaman ini, lalu kabari kami lewat WhatsApp. Emas dicek dan ditimbang di depan kamu, dan kamu yang memutuskan jadi dijual atau tidak.' },
  { q: 'Emas tanpa surat bisa dijual?', a: 'Kirim fotonya dulu lewat WhatsApp. Kami bantu cek kadar dan beratnya, lalu beri tahu perkiraan harganya.' },
  { q: 'Merek apa saja yang diterima?', a: 'Antam, UBS, Galeri 24, perak batangan, dan perhiasan berbagai kadar. Merek lain bisa ditanyakan dulu.' },
  { q: 'Bisa COD?', a: 'Bisa untuk area tertentu di Bali. Tanyakan lokasi kamu lewat WhatsApp untuk atur waktu dan tempatnya.' },
  { q: 'Kenapa harga beli dan buyback berbeda?', a: 'Harga beli adalah yang kamu bayar ke toko, sedangkan buyback adalah yang toko bayar ke kamu. Selisihnya mencakup biaya cetak dan operasional, jadi emas lebih cocok disimpan agak lama.' },
  { q: 'Apa itu portofolio Nathan?', a: 'Catatan emas kamu yang terisi sendiri tiap kali belanja di toko, lengkap dengan nilainya hari ini. Tinggal masuk pakai nomor HP, tanpa unduh aplikasi.' },
]
