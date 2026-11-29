import Head from "next/head";
import { useRouter } from "next/router";

export default function HeadObject({ children }) {
  const router = useRouter();
  const title = "Sahiti Dasari";
  const description = "Sahiti's personal website & portfolio.";
  const searchBarColor = "#ffffff";
  const keywords = "sahiti, sahiti dasari";
  const author = "Sahiti Dasari";
  const twitter = "@sahitid_";
  const url = "https://sahiti.dev";
  const canonical = `${url}${router.asPath.split(/[?#]/)[0]}`;
  const image = `${url}/og-paper-boat-drawing.gif`;
  const stillImage = `${url}/og-paper-boat.png`;
  const video = `${url}/og-paper-boat-drawing.mp4`;
  const imageAlt = "A black paper boat outline on a yellow background";
  const portrait = `${url}/sahiti-dasari-portrait.jpg`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': canonical,
    url: canonical,
    name: title,
    primaryImageOfPage: { '@type': 'ImageObject', url: stillImage, contentUrl: stillImage, caption: imageAlt },
    about: { '@type': 'Person', name: title, url, image: portrait, sameAs: ['https://www.linkedin.com/in/sahitidasari/', 'https://github.com/sahitid', 'https://x.com/sahitid_'] },
  };
  return (
    <Head>
      <meta charSet="utf-8" />
      <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <link rel="preload" href="/fonts/fraunces-soft/FrauncesSoft-Medium.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
      <title>{title}</title>
      <link rel="canonical" href={canonical} />
      <link rel="icon" type="image/x-icon" sizes="16x16 32x32 48x48" href="/favicon.ico?v=yellow-boat-1" key="favicon-ico" />
      <link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg?v=yellow-boat-1" key="favicon" />
      <meta name="robots" content="max-image-preview:large" />
      {router.pathname === '/' && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />}
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <meta name="author" content={author} />
      <meta
        name="theme-color"
        content={searchBarColor}
        media="(prefers-color-scheme: light)"
      />
      {/* <meta name="theme-color" content={darkSearchBarColor} media="(prefers-color-scheme: dark)" /> */}
      {url ? <meta property="og:url" content={canonical} /> : ""}
      <meta property="og:type" content="website" key="og:type" />
      <meta property="og:title" content={title} key="og:title" />
      <meta
        property="og:description"
        content={description}
        key="og:description"
      />
      <meta
        property="og:image"
        content={image}
        key="og:image"
      />
      <meta property="og:image:width" content="1200" key="og:image:width" />
      <meta property="og:image:height" content="630" key="og:image:height" />
      <meta property="og:image:type" content="image/gif" key="og:image:type" />
      <meta
        property="og:image:alt"
        content={imageAlt}
        key="og:image:alt"
      />
      <meta property="og:video" content={video} key="og:video" />
      <meta property="og:video:secure_url" content={video} key="og:video:secure_url" />
      <meta property="og:video:type" content="video/mp4" key="og:video:type" />
      <meta property="og:video:width" content="1200" key="og:video:width" />
      <meta property="og:video:height" content="630" key="og:video:height" />
      <meta
        name="twitter:card"
        content="summary_large_image"
        key="twitter:card"
      />
      <meta name="twitter:site" content={twitter} />
      <meta name="twitter:creator" content={twitter} />
      <meta
        name="twitter:image"
        content={stillImage}
        key="twitter:image"
      />
      <meta name="twitter:image:alt" content={imageAlt} key="twitter:image:alt" />
      {/* Add analytics here */}
      {children}
    </Head>
  );
}
