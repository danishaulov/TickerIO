import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { lessons } from "@/lib/lessons";

export const metadata = { title: "מדריך המסחר בעברית | TickerIO" };
export default function Learn() {
  return <><SiteHeader /><main id="main-content" className="edition-wrap">
    <h1 className="edition-title">מדריך המסחר</h1>
    <div className="edition-layout">
      <div>{lessons.map(lesson => <article className="lesson" key={lesson.id} id={lesson.id}>
        <p className="byline"><strong>{lesson.category}</strong></p><h2>{lesson.title}</h2>
        <p>{lesson.body}</p><div className="lesson-example"><h3>דוגמה במספרים</h3><p>{lesson.example}</p></div>
        <div className="story-actions"><Link href={lesson.href}>{lesson.action}</Link>
        <a href={lesson.url} target="_blank" rel="noopener noreferrer">{lesson.source}</a></div>
      </article>)}</div>
      <nav aria-label="נושאי המדריך" className="edition-rail"><section><h2>במדריך הזה</h2>
        <ul>{lessons.map(lesson => <li key={lesson.id}><a href={`#${lesson.id}`}>{lesson.category}</a></li>)}</ul>
      </section></nav>
    </div></main></>;
}
