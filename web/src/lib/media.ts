/* URL d'un fichier de la médiathèque. Payload imite `trailingSlash: true` de
   Next et renvoie `/api/media/file/x.jpg/` alors que le fichier est servi
   sans barre oblique : le navigateur suit d'abord une redirection 308, puis la
   vraie image. Sur un serveur de développement, ce détour rend les photos
   lentes à apparaître (grosses images surtout). On retire la barre finale. */
export function mediaSrc(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/+$/, "");
}
