import Image from "next/image";

// Staff bios. To add a headshot, drop the file in /public and set `image`
// to its path (e.g. "/team/thomas.jpg"); until then the card shows initials.
const TEAM: { name: string; bio: string; image?: string }[] = [
  {
    name: "Thomas Lu",
    bio: "Thomas Lu is a rising senior from Illinois studying Applied Math-Economics.",
  },
  {
    name: "Johan Beltre",
    bio: "Johan Beltre is a rising senior from New Jersey studying Music and Economics.",
  },
  {
    name: "Eliot Geer",
    bio: "Eliot Geer is a rising senior from Washington studying Computer Science and Modern Culture & Media.",
  },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function About() {
  return (
    <div className="flex flex-col items-center px-6 py-10">
      <span className="text-[11px] tracking-widest uppercase text-[var(--accent-reviews)] mb-2">
        About Us
      </span>
      <h2 className="text-3xl font-display font-bold mb-4 text-center">
        We are Brown Music Review.
      </h2>

      <div className="w-full max-w-2xl space-y-4">
        <p className="text-[15px] leading-relaxed text-gray-800">
          BMR is Brown University&apos;s premier music publication, and simply
          put, we love music. We love listening to it, talking about it, and
          forming strong (but malleable) opinions on it. If that sounds like you,
          write for us!
        </p>
        <p className="text-sm leading-relaxed text-gray-600 italic">
          The content of all News &amp; Publications groups recognized by USC is
          generated independently from Brown University. The statements, views,
          opinions, and information contained in the publication are personal to
          those of the authors and student group and do not necessarily reflect
          those of Brown University. The publication is not reviewed, approved, or
          endorsed by Brown University or its faculty or staff.
        </p>
      </div>

      <span className="text-[11px] tracking-widest uppercase text-[var(--accent-reviews)] mb-2 mt-12">
        Meet our staff
      </span>
      <h2 className="text-3xl font-display font-bold mb-8 text-center">
        The Team
      </h2>

      <ul className="grid grid-cols-1 sm:grid-cols-3 gap-8 max-w-4xl w-full list-none">
        {TEAM.map((member) => (
          <li key={member.name} className="flex flex-col items-center text-center">
            <div className="w-24 h-24 rounded-full overflow-hidden mb-3 border-2 border-gray-200 bg-black text-white flex items-center justify-center">
              {member.image ? (
                <Image
                  src={member.image}
                  alt={member.name}
                  width={96}
                  height={96}
                  className="object-cover w-full h-full"
                />
              ) : (
                <span aria-hidden="true" className="font-display font-bold text-xl">
                  {initials(member.name)}
                </span>
              )}
            </div>
            <p className="font-semibold text-[15px] mb-1">{member.name}</p>
            <p className="text-[13px] leading-relaxed text-gray-600 max-w-[260px]">
              {member.bio}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
