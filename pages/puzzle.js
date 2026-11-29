import Head from 'next/head';
import ReferencePuzzle from '../components/ReferencePuzzle';
import styles from '../styles/About.module.css';

export default function PuzzlePage() {
  return <>
    <Head>
      <title>Puzzle · Sahiti Dasari</title>
      <meta name="description" content="A few pieces of Sahiti. A personal, illustrated puzzle with pieces to turn over." />
    </Head>
    <main className={styles.page}>
      <h1 className={styles.visuallyHidden}>Puzzle</h1>
      <ReferencePuzzle />
    </main>
  </>;
}
