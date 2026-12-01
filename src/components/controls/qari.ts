export type QariKey = string & { readonly brand: unique symbol };

export type Qari = {
  id: QariKey;
  name: string;
  urlPath: string;
};

type Qaris = {
  [key: QariKey]: Qari;
};

const qaris: Qaris = {
  ["mishary" as QariKey]: {
    id: "mishary" as QariKey,
    name: "Mishary Alafasy",
    urlPath: "Alafasy_128kbps",
  },
  ["hudhaify" as QariKey]: {
    id: "hudhaify" as QariKey,
    name: "Ali Al-Hudhaify",
    urlPath: "Hudhaify_128kbps",
  },
  ["husary" as QariKey]: {
    id: "husary" as QariKey,
    name: "Mahmoud Al-Husary",
    urlPath: "Husary_128kbps",
  },
};

export const defaultQariKey = "mishary" as QariKey;

export default qaris;
