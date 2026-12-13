export const LOCATION = {
  streetAddress: "Av. H. Colegio Militar 9103, Dos de Junio",
  postalCode: "31134",
  addressLocality: "Chihuahua",
  addressRegion: "Chihuahua",
  addressCountry: "MX",
  address: "Av. H. Colegio Militar 9103, Dos de Junio, 31134 Chihuahua, Chihuahua, México",
  mapEmbed: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3499.725755120333!2d-106.087683!3d28.697849199999997!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x86ea43bfe2f14753%3A0x4b179052369d9460!2sAv.%20H.%20Colegio%20Militar%209103%2C%20Dos%20de%20Junio%2C%2031134%20Chihuahua%2C%20Chih.!5e0!3m2!1ses-419!2smx!4v1796962594000!5m2!1ses-419!2smx",
};

export function displayBusinessAddress(address: string) {
  return /colegio\s+militar\D*9103\b/i.test(address) ? LOCATION.address : address;
}
