/**
 * Static pilot curriculum reference data (PRD Sections 2 & 15).
 *
 * NOTE: This is static read-only reference metadata for the initial pilot
 * (CBSE Classes 9–10, Science and Information Technology), NOT a database.
 * Add more boards, grades, subjects, or syllabus versions here — or replace
 * with a database-backed curriculum service in a future phase.
 */

export interface CurriculumChapter {
  code: string;
  title: string;
  topics: string[];
}

export interface CurriculumEntry {
  id: string;
  board: string;
  classLevel: string;
  subject: string;
  syllabusVersion: string;
  chapters: CurriculumChapter[];
}

export const SUPPORTED_BOARDS = [
  "CBSE",
  "Maharashtra State Board",
  "ICSE",
  "Other",
] as const;

export const SUPPORTED_CLASSES = [
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
] as const;

export const SUPPORTED_SUBJECTS = [
  "Science",
  "Information Technology",
  "Mathematics",
  "English",
  "Social Science",
] as const;

export const PILOT_CURRICULA: CurriculumEntry[] = [
  {
    id: "cbse-9-science-pilot",
    board: "CBSE",
    classLevel: "Class 9",
    subject: "Science",
    syllabusVersion: "Pilot Reference Set (verify against latest NCERT/CBSE circular)",
    chapters: [
      {
        code: "CH01",
        title: "Matter in Our Surroundings",
        topics: ["Physical nature of matter", "States of matter", "Evaporation"],
      },
      {
        code: "CH02",
        title: "Is Matter Around Us Pure?",
        topics: ["Mixtures and solutions", "Suspensions and colloids", "Elements and compounds"],
      },
      {
        code: "CH03",
        title: "Atoms and Molecules",
        topics: ["Laws of chemical combination", "Atomic and molecular mass", "Writing chemical formulae"],
      },
      {
        code: "CH04",
        title: "Structure of the Atom",
        topics: ["Subatomic particles", "Bohr model", "Valency, isotopes and isobars"],
      },
      {
        code: "CH05",
        title: "The Fundamental Unit of Life",
        topics: ["Plasma membrane and cell wall", "Nucleus and cytoplasm", "Cell organelles"],
      },
      {
        code: "CH06",
        title: "Tissues",
        topics: ["Plant tissues", "Animal tissues"],
      },
      {
        code: "CH07",
        title: "Motion",
        topics: ["Distance and displacement", "Speed and velocity", "Acceleration and equations of motion"],
      },
      {
        code: "CH08",
        title: "Force and Laws of Motion",
        topics: ["Balanced and unbalanced forces", "Newton's laws of motion", "Inertia and momentum"],
      },
      {
        code: "CH09",
        title: "Gravitation",
        topics: ["Universal law of gravitation", "Free fall", "Mass and weight", "Thrust, pressure and buoyancy"],
      },
      {
        code: "CH10",
        title: "Work and Energy",
        topics: ["Work done by a force", "Kinetic and potential energy", "Conservation of energy and power"],
      },
      {
        code: "CH11",
        title: "Sound",
        topics: ["Production and propagation of sound", "Characteristics of sound waves", "Reflection of sound and echo"],
      },
      {
        code: "CH12",
        title: "Improvement in Food Resources",
        topics: ["Crop variety and production", "Nutrient management", "Animal husbandry"],
      },
    ],
  },
  {
    id: "cbse-10-science-pilot",
    board: "CBSE",
    classLevel: "Class 10",
    subject: "Science",
    syllabusVersion: "Pilot Reference Set (verify against latest NCERT/CBSE circular)",
    chapters: [
      {
        code: "CH01",
        title: "Chemical Reactions and Equations",
        topics: ["Balanced chemical equations", "Types of chemical reactions", "Corrosion and rancidity"],
      },
      {
        code: "CH02",
        title: "Acids, Bases and Salts",
        topics: ["Chemical properties of acids and bases", "pH scale", "Common salts and uses"],
      },
      {
        code: "CH03",
        title: "Metals and Non-metals",
        topics: ["Physical and chemical properties", "Reactivity series", "Extraction and corrosion"],
      },
      {
        code: "CH04",
        title: "Carbon and Its Compounds",
        topics: ["Covalent bonding", "Homologous series and functional groups", "Ethanol and ethanoic acid"],
      },
      {
        code: "CH05",
        title: "Life Processes",
        topics: ["Nutrition", "Respiration", "Transportation", "Excretion"],
      },
      {
        code: "CH06",
        title: "Control and Coordination",
        topics: ["Human nervous system", "Reflex action", "Hormones in plants and animals"],
      },
      {
        code: "CH07",
        title: "How Do Organisms Reproduce?",
        topics: ["Asexual reproduction", "Sexual reproduction in plants", "Human reproductive system"],
      },
      {
        code: "CH08",
        title: "Heredity",
        topics: ["Inherited traits", "Mendel's experiments", "Sex determination"],
      },
      {
        code: "CH09",
        title: "Light — Reflection and Refraction",
        topics: ["Spherical mirrors and mirror formula", "Refraction and lenses", "Power of a lens"],
      },
      {
        code: "CH10",
        title: "The Human Eye and the Colourful World",
        topics: ["Defects of vision", "Prism and dispersion", "Atmospheric refraction and scattering"],
      },
      {
        code: "CH11",
        title: "Electricity",
        topics: ["Ohm's law", "Series and parallel resistors", "Heating effect and electric power"],
      },
      {
        code: "CH12",
        title: "Magnetic Effects of Electric Current",
        topics: ["Magnetic field lines", "Force on a current-carrying conductor", "Domestic electric circuits"],
      },
      {
        code: "CH13",
        title: "Our Environment",
        topics: ["Food chains and food webs", "Ozone layer", "Waste management"],
      },
    ],
  },
  {
    id: "cbse-9-it-pilot",
    board: "CBSE",
    classLevel: "Class 9",
    subject: "Information Technology",
    syllabusVersion: "Pilot Reference Set (verify against latest CBSE Skill Education syllabus)",
    chapters: [
      {
        code: "EM01",
        title: "Communication Skills",
        topics: ["Verbal and non-verbal communication", "Writing skills", "Barriers to communication"],
      },
      {
        code: "EM02",
        title: "Self-Management Skills",
        topics: ["Self-awareness", "Self-confidence", "Time management"],
      },
      {
        code: "EM03",
        title: "ICT Skills",
        topics: ["Computer hardware and software", "Operating systems", "Internet safety"],
      },
      {
        code: "SS01",
        title: "Introduction to IT-ITeS Industry",
        topics: ["IT applications in daily life", "BPO and BPM services"],
      },
      {
        code: "SS02",
        title: "Data Entry and Keyboarding Skills",
        topics: ["Touch typing", "Typing ergonomics and accuracy"],
      },
      {
        code: "SS03",
        title: "Digital Documentation",
        topics: ["Formatting documents", "Tables and mail merge"],
      },
      {
        code: "SS04",
        title: "Electronic Spreadsheet",
        topics: ["Formulas and functions", "Charts and cell referencing"],
      },
      {
        code: "SS05",
        title: "Digital Presentation",
        topics: ["Slide layouts", "Transitions, media and presentation tips"],
      },
    ],
  },
  {
    id: "cbse-10-it-pilot",
    board: "CBSE",
    classLevel: "Class 10",
    subject: "Information Technology",
    syllabusVersion: "Pilot Reference Set (verify against latest CBSE Skill Education syllabus)",
    chapters: [
      {
        code: "EM01",
        title: "Communication Skills II",
        topics: ["Methods of communication", "Feedback cycle", "Effective writing"],
      },
      {
        code: "EM02",
        title: "Self-Management Skills II",
        topics: ["Stress management", "Goal setting", "Working independently"],
      },
      {
        code: "EM03",
        title: "ICT Skills II",
        topics: ["Operating system care", "File management", "Computer security"],
      },
      {
        code: "SS01",
        title: "Digital Documentation (Advanced)",
        topics: ["Styles and templates", "Images and objects", "Table of contents and mail merge"],
      },
      {
        code: "SS02",
        title: "Electronic Spreadsheet (Advanced)",
        topics: ["Data consolidation and subtotals", "What-if analysis and Goal Seek", "Macros and linking sheets"],
      },
      {
        code: "SS03",
        title: "Database Management System",
        topics: ["RDBMS concepts", "Tables, queries and keys", "Forms and reports"],
      },
      {
        code: "SS04",
        title: "Maintain Healthy, Safe and Secure Working Environment",
        topics: ["Workplace safety", "Ergonomics", "Emergency and hazard prevention"],
      },
    ],
  },
];

export function findCurriculum(
  board: string,
  classLevel: string,
  subject: string,
): CurriculumEntry | undefined {
  return PILOT_CURRICULA.find(
    (entry) =>
      entry.board === board &&
      entry.classLevel === classLevel &&
      entry.subject === subject,
  );
}

/**
 * Advisory suitability check for question types against subject context.
 * Never claims official board rules; warns teachers when a type is unusual.
 */
export function getQuestionTypeSuitabilityWarnings(
  subject: string,
  questionType: string,
): string | null {
  const s = subject.trim().toLowerCase();
  if (questionType === "numerical" && (s.includes("english") || s.includes("language") || s.includes("history"))) {
    return `Numerical questions are generally unsuitable for ${subject}. Consider switching to Short, Long, or Case-Based.`;
  }
  if (questionType === "diagram" && (s.includes("english") || s.includes("language"))) {
    return `Diagram-based questions are uncommon in ${subject}. Review whether this fits your chapter.`;
  }
  return null;
}

