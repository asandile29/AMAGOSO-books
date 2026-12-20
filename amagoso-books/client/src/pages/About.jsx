export default function About() {
  return (
    <div className="container">
      <section className="about-hero">
        <div className="kicker">About Us</div>
        <h1>Our vision is to make work inspiring and fulfilling</h1>
      </section>
      <section className="about-body">
        <div className="text">
          <p>Beyond providing access to books, Amagoso Books seeks to promote a culture of reading, support education, and preserve Indigenous knowledge for future generations.</p>
          <p>Our platform brings together a growing collection of literature, traditional stories, poetry, educational resources, and works that reflect the richness and diversity of South African communities.</p>
          <p>As access to relevant reading material remains a challenge for many individuals and educational institutions, traditional library systems can face limitations in accessibility, availability, and resource management.</p>
          <p>Amagoso Books offers a digital solution that enables readers and institutions to explore and access books through a convenient, centralized platform.</p>
          <p>Amagoso Books is designed to simplify the way people discover and read literature. With subscription options for individuals and institutions, alongside tools for libraries to manage their members, we aim to make accessing knowledge easier while helping keep our stories alive.</p>
          <p>Amagoso Books — Stories Rooted in Us.</p>
        </div>
        <figure className="founders" style={{ margin: 0 }}>
          <div className="f1-wrap">
            <img className="f1" src="/images/founder-1.jpg" alt="Andiso Magoso, Founder" />
            <figcaption><b>Andiso Magoso</b><span>Founder</span></figcaption>
          </div>
          <img className="f2" src="/images/founder-2.jpg" alt="Amagoso Books team member" />
        </figure>
      </section>
    </div>
  );
}
