// Build para Docker (docker compose up). La API se pide en la misma dirección que la web
// ('/api/'): en el contenedor la pasa nginx (nginx.conf) y con `ng serve -c docker` la pasa
// proxy.conf.json. Así funciona igual en esta PC (localhost:4201) que desde otro equipo de
// la red (http://<IP-de-esta-PC>:4201).
export const environment = {
  production: true,
  apiOdorem: '/api/',
};
