import type { Course, SubItem } from "$lib/types";

/*
 * IIIT Hyderabad curriculum catalog.
 *
 * Semesters 1–4 are derived from the official IIIT-H curriculum PDFs (curriculums/).
 * Semesters 5–10 and postgraduate (M.Tech CSE, MS by Research, PhD) entries are derived
 * from the official IIIT-H curriculum PDFs and cross-referenced with GradeVault's
 * IIIT-H templates (https://github.com/amey-op/GradeVault):
 *
 * MIT License — Copyright (c) 2026 Amey Patel
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this
 * software and associated documentation files (the "Software"), to deal in the Software
 * without restriction, including without limitation the rights to use, copy, modify,
 * merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to the following
 * conditions: The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
 * INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
 * PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
 * HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
 * CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE
 * OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

function makeItems(
  prefix: string,
  label: string,
  n: number,
  maxScore = 100,
): SubItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-${label.toLowerCase().replace(/\s/g, "-")}-${i + 1}`,
    name: `${label} ${i + 1}`,
    score: null,
    maxScore,
  }));
}

export const DEFAULT_COURSES: Course[] = [
  {
    id: "cs6201",
    name: "ISS",
    fullName: "Introduction to Software Systems",
    color: "#22d3ee",
    components: [
      {
        id: "iss-quiz",
        name: "Quiz",
        weight: 10,
        maxScore: 160,
        score: null,
        subItems: makeItems("iss", "Quiz", 2, 80),
      },
      {
        id: "iss-midsem",
        name: "Midsem",
        weight: 15,
        maxScore: 100,
        score: null,
      },
      {
        id: "iss-midlab",
        name: "Midlab",
        weight: 15,
        maxScore: 100,
        score: null,
      },
      {
        id: "iss-endsem",
        name: "Endsem",
        weight: 15,
        maxScore: 100,
        score: null,
      },
      {
        id: "iss-endlab",
        name: "Endlab",
        weight: 20,
        maxScore: 100,
        score: null,
      },
      {
        id: "iss-assignment",
        name: "Assignment",
        weight: 5,
        maxScore: 100,
        score: null,
      },
      {
        id: "iss-labs",
        name: "Labs & Paper Assignments",
        weight: 10,
        maxScore: 100,
        score: null,
      },
      {
        id: "iss-project",
        name: "Project",
        weight: 10,
        maxScore: 100,
        score: null,
      },
    ],
  },
  {
    id: "cs2201",
    name: "CSO",
    fullName: "Computer Systems Organisation",
    color: "#a78bfa",
    components: [
      {
        id: "cso-quiz",
        name: "Quiz",
        weight: 10,
        maxScore: 100,
        score: null,
        subItems: makeItems("cso", "Quiz", 2),
      },
      {
        id: "cso-midsem",
        name: "Midsem",
        weight: 15,
        maxScore: 100,
        score: null,
      },
      {
        id: "cso-endsem",
        name: "Endsem",
        weight: 25,
        maxScore: 100,
        score: null,
      },
      {
        id: "cso-endlab",
        name: "Endlab + Inclass Test",
        weight: 20,
        maxScore: 100,
        score: null,
        subItems: [
          { id: "cso-endlab-1", name: "Endlab", score: null, maxScore: 100 },
          {
            id: "cso-endlab-2",
            name: "Inclass Test",
            score: null,
            maxScore: 100,
          },
        ],
      },
      {
        id: "cso-assignments",
        name: "Assignments",
        weight: 30,
        maxScore: 100,
        score: null,
        subItems: makeItems("cso", "Assignment", 3),
      },
    ],
  },
  {
    id: "cs3303",
    name: "IoT",
    fullName: "Introduction to IoT",
    color: "#34d399",
    components: [
      {
        id: "iot-midsem",
        name: "Midsem",
        weight: 30,
        maxScore: 100,
        score: null,
      },
      {
        id: "iot-endsem",
        name: "Endsem",
        weight: 30,
        maxScore: 100,
        score: null,
      },
      {
        id: "iot-labs",
        name: "Labs",
        weight: 10,
        maxScore: 100,
        score: null,
        subItems: makeItems("iot", "Lab", 8),
      },
      {
        id: "iot-project",
        name: "Project",
        weight: 30,
        maxScore: 100,
        score: null,
      },
    ],
  },
  {
    id: "ma2101",
    name: "LA",
    fullName: "Linear Algebra",
    color: "#fb923c",
    components: [
      {
        id: "la-quiz",
        name: "Quiz",
        weight: 20,
        maxScore: 100,
        score: null,
        subItems: makeItems("la", "Quiz", 2),
      },
      {
        id: "la-midsem",
        name: "Midsem",
        weight: 20,
        maxScore: 100,
        score: null,
      },
      {
        id: "la-assignments",
        name: "Assignments",
        weight: 30,
        maxScore: 100,
        score: null,
      },
      {
        id: "la-endsem",
        name: "Endsem",
        weight: 30,
        maxScore: 100,
        score: null,
      },
    ],
  },
  {
    id: "cs1201",
    name: "DSA",
    fullName: "Data Structures & Algorithms",
    color: "#f472b6",
    components: [
      {
        id: "dsa-assignments",
        name: "Assignments",
        weight: 9,
        maxScore: 100,
        score: null,
        subItems: makeItems("dsa", "Assignment", 3),
      },
      {
        id: "dsa-labs",
        name: "Labs",
        weight: 20,
        maxScore: 300,
        score: null,
        subItems: makeItems("dsa", "Lab", 9, 300),
        bestOf: 8,
      },
      {
        id: "dsa-sliptests",
        name: "Slip Tests",
        weight: 8,
        maxScore: 100,
        score: null,
        subItems: makeItems("dsa", "Slip Tests", 9),
        bestOf: 8,
      },
      {
        id: "dsa-revision",
        name: "Graded Revision Lab",
        weight: 5,
        maxScore: 100,
        score: null,
      },
      {
        id: "dsa-midlab",
        name: "Midlab",
        weight: 8,
        maxScore: 100,
        score: null,
      },
      {
        id: "dsa-endlab",
        name: "Endlab",
        weight: 13,
        maxScore: 100,
        score: null,
      },
      {
        id: "dsa-midsem",
        name: "Midsem",
        weight: 15,
        maxScore: 100,
        score: null,
      },
      {
        id: "dsa-endsem",
        name: "Endsem",
        weight: 22,
        maxScore: 100,
        score: null,
      },
    ],
  },
];

export const COURSE_PALETTE = [
  "#22d3ee", "#a78bfa", "#34d399", "#fb923c",
  "#f472b6", "#60a5fa", "#f97316", "#10b981",
] as const;

export type BranchGroup = "ug" | "pg";

export type BranchInfo = {
  key: string;
  label: string;
  group: BranchGroup;
  note?: string;
};

/** Credits from the IIIT-H curriculum PDFs (curriculums/) and GradeVault templates, keyed by catalog id. */
export const COURSE_CREDITS: Record<string, number> = {
  // Semester 1
  ma5101: 4, ma1101: 4, ma4101: 4, cs0101: 5, ec2101: 5, hs8101: 4, hs4102: 4,
  hs7101: 2, gs0101: 4, cl1101: 4, sc4101: 2, ec5101: 4, ec2102: 2,
  // Semester 2
  ma2101: 4, cs3303: 3, cs1201: 5, cs6201: 2, cs2201: 4, gs0301: 2, hs0201: 4,
  cl1102: 4, cl3101: 4, sc1102: 2, sc1101: 2, sc2101: 4, sc4102: 2, ec2103: 5, ec5102: 4,
  // Semester 3
  ma6101: 4, ma6102: 4, cs4301: 2, cs1302: 2, cs1301: 4, cs3301: 4, cs4408: 4, ec3202: 3,
  sc1110: 4, hs0202: 4, cs2203: 4, cl3202: 4, sc1203: 4, sc3101: 4, sc4110: 2,
  ec5201: 5, ec5202: 4, ec6201: 4,
  // Semester 4
  cs6301: 4, cs7301: 4, cs9440: 4, gs3401: 4, sc1111: 4, hs8102: 4, hs0302: 4, hs7301: 4,
  cs7303: 2, csl1204: 4, cs7401: 4, sc1204: 2, sc1205: 2, sc2203: 2, sc2202: 2, sc4111: 2,
  ec5203: 4, ec2202: 4, ec6202: 2,
  // Semesters 5–10 core, honours, BTP & thesis courses
  cs7404: 4, cs7501: 4, gs_webgis: 4, hs0303: 4, hs_ctr_2: 4,
  sc2304: 2, sc2305: 2, sc3202: 2, sc3203: 2,
  cs9301: 2, cs9302: 2, cs9303: 2, cs9401: 2, cs9402: 2, cs9403: 2, cs9605: 12,
  ec9301: 2, ec9302: 2, ec9303: 2, ec9401: 2, ec9402: 2, ec9403: 2, ec9605: 12,
  sc9302: 2, sc9303: 2, sc9402: 2, sc9403: 2, sc9605: 12,
  cl9302: 2, cl9303: 2, cl9402: 2, cl9403: 2, cl9605: 12,
  hs9302: 2, hs9303: 2, hs9402: 2, hs9403: 2, hs9605: 12,
  cg_hons_1: 2, cg_hons_2: 2, cg_hons_3: 2, cg_hons_4: 2, cg9605: 12,
  // Semesters 5–10 elective slots
  csx3nn_2: 2,
  cs_bouq_1: 4, cs_bouq_2: 4, cs_bouq_3: 4, cs_bouq_4: 4, cs_bouq_5: 4,
  cs_strm_1: 4, cs_strm_2: 4, cs_strm_3: 4,
  cs_elec_1: 4, cs_elec_2: 4, cs_elec_3: 4, cs_elec_4: 4, cs_elec_5: 4,
  cg_strm_1: 4, cg_strm_2: 4, cg_strm_3: 4, cg_strm_4: 4,
  cl_strm_1: 4, cl_strm_2: 4, cl_strm_3: 4, cl_strm_4: 2,
  cns_elec_1: 4, cns_elec_2: 4, cns_elec_3: 4, cns_elec_4: 4, cns_elec_5: 4,
  ec_sf_2: 4, ec_se_1: 4, ec_se_2: 4, ec_se_3: 4, ec_se_4: 4, ec_se_5: 4, ec_se_6: 4,
  sc_elec_1: 4, sc_elec_2: 4,
  hs_elec_1: 4, hs_elec_2: 4, hs_elec_3: 4, hs_elec_4: 4, hs_elec_5: 4, hs_elec_6: 4,
  oe_elec_1: 4, oe_elec_2: 4, oe_elec_3: 4, oe_elec_4: 4, oe_elec_5: 4,
  ma_elec: 4, ethics_1: 2, ethics_2: 2,
  // Postgraduate: M.Tech CSE
  mt_dsaps: 6, mt_mcs_1: 2, mt_mcs_2: 2, mt_ssd: 4, mt_aos: 4,
  mt_bouq_1: 4, mt_bouq_2: 4, mt_bouq_3: 4, mt_bouq_4: 4,
  mt_area_1: 4, mt_area_2: 4, mt_area_3: 4, mt_area_4: 4, mt_area_5: 4,
  mt_breadth: 4, mt_oe_1: 4, mt_oe_2: 4,
};

/** Build a Course with empty components (seeded via addCourseWithDefaults). */
function cr(id: string, name: string, fullName: string, ci: number): Course {
  return {
    id,
    name,
    fullName,
    color: COURSE_PALETTE[ci % COURSE_PALETTE.length],
    credits: COURSE_CREDITS[id] ?? null,
    components: [],
  };
}

export const SEM_DATA: Record<string, Record<string, Course[]>> = {
  /* ── CGD  Computer Science & Geospatial Technology (Dual Degree) ── */
  CGD: {
    "Semester 1": [
      cr("ma1101", "MA1.101", "Discrete Structures", 0),
      cr("cs0101", "CS0.101", "Computer Programming", 1),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontroller", 2),
      cr("gs0101", "GS0.101", "Spatial Thinking and Practice", 3),
    ],
    "Semester 2": [
      // CGD's curriculum codes Linear Algebra as MA3.101; it is the same course as the ma2101 template.
      cr("ma2101", "MA3.101", "Linear Algebra", 0),
      cr("cs3303", "CS3.303", "Introduction to IoT", 1),
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 2),
      cr("cs6201", "CS6.201", "Introduction to Software Systems", 3),
      cr("cs2201", "CS2.201", "Computer Systems Organization", 4),
      cr("gs0301", "GS0.301", "Introduction to Spatial Sciences & Technology", 5),
    ],
    "Semester 3": [
      cr("ma6101", "MA6.101", "Probability and Statistics", 0),
      cr("cs4301", "CS4.301", "Data and Applications", 1),
      cr("cs1302", "CS1.302", "Automata Theory", 2),
      cr("cs1301", "CS1.301", "Algorithm Analysis and Design", 3),
      cr("cs3301", "CS3.301", "Operating Systems and Networks", 4),
      cr("cs4408", "CS4.408", "Spatial Informatics", 5),
      cr("ec3202", "EC3.202", "Embedded Systems Workshop", 6),
    ],
    "Semester 4": [
      cr("cs9440", "CS9.440", "Remote Sensing", 0),
      cr("gs3401", "GS3.401", "Geospatial for Sustainable Development", 1),
      cr("cs7301", "CS7.301", "Machine, Data and Learning", 2),
      cr("cs6301", "CS6.301", "Design and Analysis of Software Systems", 3),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 4),
    ],
    "Semester 5": [
      cr("cg_hons_1", "CG HONS 1", "Honours-1", 0),
      cr("cs7404", "CS7.404", "Digital Image Processing (Foundation Breadth)", 1),
      // CGD's PDF prints MA2.101 for Real Analysis; use ma4101 / MA4.101 so it does not collide
      // with Linear Algebra (ma2101 in DEFAULT_COURSES) or hijack catalogIdForName("MA2.101").
      cr("ma4101", "MA4.101", "Real Analysis", 2),
      cr("gs_webgis", "CG CORE", "WebGIS and Geospatial Standards", 3),
      cr("cg_strm_1", "CG STRM 1", "CG Stream Elective-1", 4),
      cr("sc1110", "SC1.110", "Science-1", 5),
    ],
    "Semester 6": [
      cr("cg_hons_2", "CG HONS 2", "Honours-2", 0),
      cr("csx3nn_2", "CSx.3nn", "Theory/Foundation Breadth Elective-2", 1),
      cr("sc1111", "SC1.111", "Science-2", 2),
      cr("hs_elec_1", "HS ELEC 1", "HSS Elective-1", 3),
      cr("cs_elec_1", "CS ELEC 1", "CS/Bouquet Elective-1", 4),
      cr("cg_strm_2", "CG STRM 2", "CG Stream Elective-2", 5),
    ],
    "Semester 7": [
      cr("cg_hons_3", "CG HONS 3", "Honours-3", 0),
      cr("cg_strm_3", "CG STRM 3", "CG Stream Elective-3", 1),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 2),
      cr("cs_elec_2", "CS ELEC 2", "CS Bouquet/Elective-2", 3),
      cr("sc_elec_1", "SC ELEC 1", "Science Elective-1", 4),
      cr("ethics_1", "ETHICS 1", "Basics of Ethics", 5),
    ],
    "Semester 8": [
      cr("cg_hons_4", "CG HONS 4", "Honours-4", 0),
      cr("oe_elec_2", "OE 2", "Open Elective-2", 1),
      cr("cg_strm_4", "CG STRM 4", "CG Stream Elective-4", 2),
      cr("sc_elec_2", "SC ELEC 2", "Science Elective-2", 3),
      cr("hs_elec_2", "HS ELEC 2", "HSS Elective-2", 4),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 5),
    ],
    "Semester 9": [
      cr("cg9605", "CG9.605", "Thesis", 0),
    ],
    "Semester 10": [
      cr("cg9605", "CG9.605", "Thesis", 0),
    ],
  },

  /* ── CHD  Computer Science & Human Sciences (Dual Degree) ──────── */
  CHD: {
    "Semester 1": [
      cr("ma5101", "MA5.101", "Discrete Structures", 0),
      cr("hs4102", "HS4.102", "Making of Contemporary India", 1),
      cr("cs0101", "CS0.101", "Computer Programming", 2),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontroller", 3),
      cr("hs7101", "HS7.101", "Human Sciences Lab-1", 4),
    ],
    "Semester 2": [
      cr("ma2101", "MA2.101", "Linear Algebra", 0),
      cr("hs8101", "HS8.101", "Making of the Contemporary World", 1),
      cr("hs0201", "HS0.201", "Thinking & Knowing in the Human Sciences - I", 2),
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 3),
      cr("cs6201", "CS6.201", "Introduction to Software Systems", 4),
    ],
    "Semester 3": [
      cr("ma6101", "MA6.101", "Probability and Statistics", 0),
      cr("cs1301", "CS1.301", "Algorithm Analysis and Design", 1),
      cr("cs4301", "CS4.301", "Data and Applications", 2),
      cr("cs1302", "CS1.302", "Automata Theory", 3),
      cr("hs0202", "HS0.202", "Thinking and Knowing in the Human Sciences - II", 4),
      cr("hs0216", "HS0.216", "Thinking and Knowing in the Human Sciences - III", 5),
    ],
    "Semester 4": [
      cr("cs2201", "CS2.201", "Computer Systems Organization", 0),
      cr("cs7301", "CS7.301", "Machine, Data and Learning", 1),
      cr("cs6301", "CS6.301", "Design and Analysis of Software Systems", 2),
      cr("hs0302", "HS0.302", "Research Methods in Human Sciences", 3),
      cr("hs7301", "HS7.301", "Science Technology Society", 4),
      cr("hs8305", "HS8.305", "Knowing India Through Data", 5),
    ],
    "Semester 5": [
      cr("hs9302", "HS9.302", "Honours-1", 0),
      // CHD's PDF misprints CS2.201 (CSO) for Operating Systems and Networks; use CS3.301 so it matches OSN and never collides with cs2201.
      cr("cs3301", "CS3.301", "Operating Systems and Networks", 1),
      cr("hs0303", "HS0.303", "Applied Ethics", 2),
      cr("cs_elec_1", "CS ELEC 1", "CS Elective-1", 3),
      cr("sc1110", "SC1.110", "Science-1", 4),
      cr("hs_elec_2", "HS ELEC 2", "Human Sciences Elective-2", 5),
    ],
    "Semester 6": [
      cr("hs9303", "HS9.303", "Honours-2", 0),
      cr("cs_elec_2", "CS ELEC 2", "CS Elective-2", 1),
      cr("cs_elec_3", "CS ELEC 3", "CS Elective-3", 2),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 3),
      cr("sc1111", "SC1.111", "Science-2", 4),
      cr("hs_elec_3", "HS ELEC 3", "Human Sciences Elective-3", 5),
    ],
    "Semester 7": [
      cr("hs9402", "HS9.402", "Honours-3", 0),
      cr("hs_elec_4", "HS ELEC 4", "Human Sciences Elective-4", 1),
      cr("hs_elec_5", "HS ELEC 5", "Human Sciences Elective-5", 2),
      cr("ma_elec", "MA ELEC", "Maths Elective", 3),
      cr("cs_elec_4", "CS ELEC 4", "CS Elective-4", 4),
      cr("oe_elec_3", "OE 3", "Open Elective-3", 5),
    ],
    "Semester 8": [
      cr("hs9403", "HS9.403", "Honours-4", 0),
      cr("hs_elec_6", "HS ELEC 6", "Human Sciences Elective-6", 1),
      cr("hs_ctr_2", "HS CORE", "Classical Text Readings-II", 2),
      cr("cs_elec_5", "CS ELEC 5", "CS Elective-5", 3),
      cr("oe_elec_4", "OE 4", "Open Elective-4", 4),
    ],
    "Semester 9": [
      cr("hs9605", "HS9.605", "Thesis", 0),
    ],
    "Semester 10": [
      cr("hs9605", "HS9.605", "Thesis", 0),
    ],
  },

  /* ── CLD  Computer Science & Linguistics (Dual Degree) ─────────── */
  CLD: {
    "Semester 1": [
      cr("ma5101", "MA5.101", "Discrete Structures", 0),
      cr("cl1101", "CL1.101", "Intro to Linguistics-1", 1),
      cr("cs0101", "CS0.101", "Computer Programming", 2),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontroller", 3),
    ],
    "Semester 2": [
      cr("ma2101", "MA2.101", "Linear Algebra", 0),
      cr("cl1102", "CL1.102", "Introduction to Linguistics-2", 1),
      cr("cl3101", "CL3.101", "Computational Linguistics-1", 2),
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 3),
      cr("cs6201", "CS6.201", "Introduction to Software Systems", 4),
      cr("cs2201", "CS2.201", "Computer Systems Organization", 5),
    ],
    "Semester 3": [
      cr("ma6101", "MA6.101", "Probability and Statistics", 0),
      cr("cs2203", "CS2.203", "Language and Society", 1),
      cr("cl3202", "CL3.202", "Computational Linguistics-2", 2),
      cr("cs1301", "CS1.301", "Algorithm Analysis and Design", 3),
      cr("cs1302", "CS1.302", "Automata Theory", 4),
      cr("cs4301", "CS4.301", "Data and Applications", 5),
    ],
    "Semester 4": [
      cr("cs7303", "CS7.303", "Digital Signal Analysis", 0),
      cr("csl1204", "CSL1.204", "Language Typology and Universals", 1),
      cr("cs7401", "CS7.401", "Introduction to Natural Language Processing", 2),
      cr("cs6301", "CS6.301", "Design and Analysis of Software Systems", 3),
      cr("cs7301", "CS7.301", "Machine, Data and Learning", 4),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 5),
    ],
    "Semester 5": [
      cr("cl9302", "CL9.302", "Honours-1", 0),
      cr("cs7501", "CS7.501", "Advanced NLP", 1),
      // CLD's PDF misprints CS2.201 (CSO) for Operating Systems and Networks; use CS3.301 so it matches OSN and never collides with cs2201.
      cr("cs3301", "CS3.301", "Operating Systems and Networks", 2),
      cr("cs_elec_1", "CS ELEC 1", "CS Elective-1", 3),
      cr("sc1110", "SC1.110", "Science-1", 4),
      cr("hs_elec_1", "HS ELEC 1", "HSS Elective-1", 5),
    ],
    "Semester 6": [
      cr("cl9303", "CL9.303", "Honours-2", 0),
      cr("cl_strm_1", "CL STRM 1", "CL Stream Elective-1", 1),
      cr("cs_elec_2", "CS ELEC 2", "CS Elective-2", 2),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 3),
      cr("sc1111", "SC1.111", "Science-2", 4),
      cr("hs_elec_2", "HS ELEC 2", "HSS Elective-2", 5),
    ],
    "Semester 7": [
      cr("cl9402", "CL9.402", "Honours-3", 0),
      cr("cl_strm_2", "CL STRM 2", "CL Stream Elective-2", 1),
      cr("cl_strm_3", "CL STRM 3", "CL Stream Elective-3", 2),
      cr("ethics_1", "ETHICS 1", "Ethics-1", 3),
      cr("cs_elec_3", "CS ELEC 3", "CS Elective-3", 4),
      cr("oe_elec_2", "OE 2", "Open Elective-2", 5),
    ],
    "Semester 8": [
      cr("cl9403", "CL9.403", "Honours-4", 0),
      cr("ma_elec", "MA ELEC", "Maths Elective", 1),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 2),
      cr("cl_strm_4", "CL STRM 4", "CL Stream Elective-4", 3),
      cr("cs_elec_4", "CS ELEC 4", "CS Elective-4", 4),
      cr("oe_elec_3", "OE 3", "Open Elective-3", 5),
    ],
    "Semester 9": [
      cr("cl9605", "CL9.605", "Thesis", 0),
    ],
    "Semester 10": [
      cr("cl9605", "CL9.605", "Thesis", 0),
    ],
  },

  /* ── CND  Computer Science & Natural Sciences (Dual Degree) ────── */
  CND: {
    "Semester 1": [
      cr("ma5101", "MA5.101", "Discrete Structures", 0),
      cr("ma4101", "MA4.101", "Real Analysis", 1),
      cr("sc4101", "SC4.101", "Computing in Sciences-1", 2),
      cr("cs0101", "CS0.101", "Computer Programming", 3),
      cr("ec2101", "EC2.101", "Digital Systems & Microcontrollers", 4),
    ],
    "Semester 2": [
      cr("ma2101", "MA2.101", "Linear Algebra", 0),
      cr("sc1102", "SC1.102", "Classical Mechanics", 1),
      cr("sc1101", "SC1.101", "Electrodynamics", 2),
      cr("sc2101", "SC2.101", "General & Structural Chemistry", 3),
      cr("sc4102", "SC4.102", "Computing in Sciences-2", 4),
      cr("cs1201", "CS1.201", "Data Structures & Algorithms", 5),
      cr("cs6201", "CS6.201", "Introduction to Software Systems", 6),
    ],
    "Semester 3": [
      cr("ma6102", "MA6.102", "Probability and Random Processes", 0),
      cr("sc1203", "SC1.203", "Quantum Mechanics", 1),
      cr("sc3101", "SC3.101", "Introduction to Biology", 2),
      cr("sc4110", "SC4.110", "Science Lab-1", 3),
      cr("cs1302", "CS1.302", "Automata Theory", 4),
      cr("cs4301", "CS4.301", "Data and Applications", 5),
      cr("cs1301", "CS1.301", "Algorithm Analysis and Design", 6),
    ],
    "Semester 4": [
      cr("cs2201", "CS2.201", "Computer Systems Organization", 0),
      cr("cs7301", "CS7.301", "Machine, Data and Learning", 1),
      cr("cs6301", "CS6.301", "Design & Analysis of Software Systems", 2),
      cr("sc1204", "SC1.204", "Thermodynamics", 3),
      cr("sc1205", "SC1.205", "Statistical Mechanics", 4),
      cr("sc2203", "SC2.203", "Biomolecular Structures", 5),
      cr("sc2202", "SC2.202", "Organic Chemistry", 6),
      cr("sc4111", "SC4.111", "Science Lab-2", 7),
    ],
    "Semester 5": [
      cr("cs3301", "CS3.301", "Operating Systems and Networks", 0),
      cr("cs_elec_1", "CS ELEC 1", "CS Elective-1", 1),
      cr("sc2304", "SC2.304", "Spectroscopy", 2),
      cr("sc2305", "SC2.305", "Chemical Kinetics", 3),
      cr("sc3202", "SC3.202", "Bioinformatics", 4),
      cr("sc3203", "SC3.203", "Systems Biology", 5),
      cr("sc9302", "SC9.302", "CNS Honours-1", 6),
    ],
    "Semester 6": [
      cr("cns_elec_1", "CNS ELEC 1", "CNS Elective-1", 0),
      cr("cns_elec_2", "CNS ELEC 2", "CNS Elective-2", 1),
      cr("cs_elec_2", "CS ELEC 2", "CS Elective-2", 2),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 3),
      cr("sc9303", "SC9.303", "CNS Honours-2", 4),
    ],
    "Semester 7": [
      cr("cns_elec_3", "CNS ELEC 3", "CNS Elective-3", 0),
      cr("cs_elec_3", "CS ELEC 3", "CS Elective-3", 1),
      cr("cs_elec_4", "CS ELEC 4", "CS Elective-4", 2),
      cr("ethics_1", "ETHICS 1", "Ethics-1", 3),
      cr("sc9402", "SC9.402", "CNS Honours-3", 4),
    ],
    "Semester 8": [
      cr("cns_elec_4", "CNS ELEC 4", "CNS Elective-4", 0),
      cr("cns_elec_5", "CNS ELEC 5", "CNS Elective-5", 1),
      cr("cs_elec_5", "CS ELEC 5", "CS Elective-5", 2),
      cr("hs_elec_1", "HS ELEC 1", "HSS Elective-1", 3),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 4),
      cr("sc9403", "SC9.403", "CNS Honours-4", 5),
    ],
    "Semester 9": [
      cr("oe_elec_1", "OE 1", "Open Elective-1", 0),
      cr("sc9605", "SC9.605", "Thesis", 1),
    ],
    "Semester 10": [
      cr("oe_elec_2", "OE 2", "Open Elective-2", 0),
      cr("sc9605", "SC9.605", "Thesis", 1),
    ],
  },

  /* ── CSD  Computer Science (Dual Degree) ───────────────────────── */
  CSD: {
    "Semester 1": [
      cr("ma5101", "MA5.101", "Discrete Structures", 0),
      cr("cs0101", "CS0.101", "Computer Programming", 1),
      cr("ma4101", "MA4.101", "Real Analysis", 2),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontrollers", 3),
    ],
    "Semester 2": [
      cr("ma2101", "MA2.101", "Linear Algebra", 0),
      cr("cs3303", "CS3.303", "Introduction to IoT", 1),
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 2),
      cr("cs6201", "CS6.201", "Introduction to Software Systems", 3),
      cr("cs2201", "CS2.201", "Computer Systems Organization", 4),
    ],
    "Semester 3": [
      cr("ma6101", "MA6.101", "Probability and Statistics", 0),
      cr("cs4301", "CS4.301", "Data and Applications", 1),
      cr("cs1302", "CS1.302", "Automata Theory", 2),
      cr("cs1301", "CS1.301", "Algorithm Analysis and Design", 3),
      cr("cs3301", "CS3.301", "Operating Systems and Networks", 4),
      cr("sc1110", "SC1.110", "Science-1", 5),
      cr("ec3202", "EC3.202", "Embedded Systems Workshop", 6),
    ],
    "Semester 4": [
      cr("cs6301", "CS6.301", "Design and Analysis of Software Systems", 0),
      cr("cs7301", "CS7.301", "Machine, Data and Learning", 1),
      cr("sc1111", "SC1.111", "Science-2", 2),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 3),
    ],
    "Semester 5": [
      cr("cs_bouq_1", "BOUQUET 1", "Bouquet Course-1", 0),
      cr("sc_elec_1", "SC ELEC 1", "Science Elective-1", 1),
      cr("hs_elec_1", "HS ELEC 1", "HS Elective-1", 2),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 3),
      cr("cs_strm_1", "CS STRM 1", "Stream Elective-1", 4),
      cr("cs9302", "CS9.302", "Honours-1", 5),
    ],
    "Semester 6": [
      cr("cs_strm_2", "CS STRM 2", "Stream Elective-2", 0),
      cr("cs_bouq_2", "BOUQUET 2", "Bouquet Course-2", 1),
      cr("cs_bouq_3", "BOUQUET 3", "Bouquet Course-3", 2),
      cr("hs_elec_2", "HS ELEC 2", "HS Elective-2", 3),
      cr("oe_elec_2", "OE 2", "Open Elective-2", 4),
      cr("cs9303", "CS9.303", "Honours-2", 5),
    ],
    "Semester 7": [
      cr("cs_strm_3", "CS STRM 3", "Stream Elective-3", 0),
      cr("oe_elec_3", "OE 3", "Open Elective-3", 1),
      cr("cs_bouq_4", "BOUQUET 4", "Bouquet Course-4", 2),
      cr("oe_elec_4", "OE 4", "Open Elective-4", 3),
      cr("ethics_1", "ETHICS 1", "Ethics-1", 4),
      cr("cs9402", "CS9.402", "Honours-3", 5),
    ],
    "Semester 8": [
      cr("cs_bouq_5", "BOUQUET 5", "Bouquet Course-5", 0),
      cr("hs_elec_3", "HS ELEC 3", "HS Elective-3", 1),
      cr("oe_elec_5", "OE 5", "Open Elective-5", 2),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 3),
      cr("sc_elec_2", "SC ELEC 2", "Science Elective-2", 4),
      cr("cs9403", "CS9.403", "Honours-4", 5),
    ],
    "Semester 9": [
      cr("cs9605", "CS9.605", "Thesis", 0),
    ],
    "Semester 10": [
      cr("cs9605", "CS9.605", "Thesis", 0),
    ],
  },

  /* ── CSE  Computer Science & Engineering ───────────────────────── */
  CSE: {
    "Semester 1": [
      cr("ma5101", "MA5.101", "Discrete Structures", 0),
      cr("cs0101", "CS0.101", "Computer Programming", 1),
      cr("ma4101", "MA4.101", "Real Analysis", 2),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontrollers", 3),
    ],
    "Semester 2": [
      cr("ma2101", "MA2.101", "Linear Algebra", 0),
      cr("cs3303", "CS3.303", "Introduction to IoT", 1),
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 2),
      cr("cs6201", "CS6.201", "Introduction to Software Systems", 3),
      cr("cs2201", "CS2.201", "Computer Systems Organization", 4),
    ],
    "Semester 3": [
      cr("ma6101", "MA6.101", "Probability and Statistics", 0),
      cr("cs4301", "CS4.301", "Data and Applications", 1),
      cr("cs1302", "CS1.302", "Automata Theory", 2),
      cr("cs1301", "CS1.301", "Algorithm Analysis and Design", 3),
      cr("cs3301", "CS3.301", "Operating Systems and Networks", 4),
      cr("sc1110", "SC1.110", "Science-1", 5),
      cr("ec3202", "EC3.202", "Embedded Systems Workshop", 6),
    ],
    "Semester 4": [
      cr("cs6301", "CS6.301", "Design and Analysis of Software Systems", 0),
      cr("cs7301", "CS7.301", "Machine, Data and Learning", 1),
      cr("sc1111", "SC1.111", "Science-2", 2),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 3),
    ],
    "Semester 5": [
      cr("cs_bouq_1", "BOUQUET 1", "Bouquet Course-1", 0),
      cr("sc_elec_1", "SC ELEC 1", "Science Elective-1", 1),
      cr("hs_elec_1", "HS ELEC 1", "HS Elective-1", 2),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 3),
    ],
    "Semester 6": [
      cr("cs9301", "CS9.301", "BTP-1 / Honours-2", 0),
      cr("cs_bouq_2", "BOUQUET 2", "Bouquet Course-2", 1),
      cr("cs_bouq_3", "BOUQUET 3", "Bouquet Course-3", 2),
      cr("hs_elec_2", "HS ELEC 2", "HS Elective-2", 3),
      cr("oe_elec_2", "OE 2", "Open Elective-2", 4),
    ],
    "Semester 7": [
      cr("cs9401", "CS9.401", "BTP-2 / Honours-3", 0),
      cr("oe_elec_3", "OE 3", "Open Elective-3", 1),
      cr("cs_bouq_4", "BOUQUET 4", "Bouquet Course-4", 2),
      cr("oe_elec_4", "OE 4", "Open Elective-4", 3),
      cr("ethics_1", "ETHICS 1", "Ethics-1", 4),
    ],
    "Semester 8": [
      cr("cs_bouq_5", "BOUQUET 5", "Bouquet Course-5", 0),
      cr("hs_elec_3", "HS ELEC 3", "HS Elective-3", 1),
      cr("oe_elec_5", "OE 5", "Open Elective-5", 2),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 3),
      cr("sc_elec_2", "SC ELEC 2", "Science Elective-2", 4),
    ],
  },

  /* ── ECE  Electronics & Communication Engineering ──────────────── */
  ECE: {
    "Semester 1": [
      cr("ec5101", "EC5.101", "Networks, Signals and Systems", 0),
      cr("ma4101", "MA4.101", "Real Analysis", 1),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontrollers", 2),
      cr("cs0101", "CS0.101", "Computer Programming", 3),
      cr("ec2102", "EC2.102", "Electronic Workshop-1", 4),
    ],
    "Semester 2": [
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 0),
      cr("ma2101", "MA2.101", "Linear Algebra", 1),
      cr("ec2103", "EC2.103", "Analog Electronic Circuits", 2),
      cr("ec5102", "EC5.102", "Information and Communication", 3),
    ],
    "Semester 3": [
      cr("ma6102", "MA6.102", "Probability and Random Processes", 0),
      cr("ec5201", "EC5.201", "Signal Processing", 1),
      cr("ec5202", "EC5.202", "Systems Thinking", 2),
      cr("ec6201", "EC6.201", "VLSI Design", 3),
      cr("sc1110", "SC1.110", "Science-1", 4),
    ],
    "Semester 4": [
      cr("ec5203", "EC5.203", "Communication Theory", 0),
      cr("ec2202", "EC2.202", "Electronic Workshop-2", 1),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 2),
      cr("ec6202", "EC6.202", "Intro to Processor Architecture", 3),
    ],
    "Semester 5": [
      cr("ec_sf_2", "SF ELEC 2", "Stream Foundation-2", 0),
      cr("ec_se_1", "SE ELEC 1", "Stream Elective-1", 1),
      cr("ma_elec", "MA ELEC", "Maths Elective", 2),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 3),
      cr("hs_elec_1", "HS ELEC 1", "HSS Elective-1", 4),
    ],
    "Semester 6": [
      cr("oe_elec_2", "OE 2", "Open Elective-2", 0),
      cr("sc1111", "SC1.111", "Science-2", 1),
      cr("ec_se_2", "SE ELEC 2", "Stream Elective-2", 2),
      cr("ec9301", "EC9.301", "B.Tech Project (BTP)-1", 3),
      cr("hs_elec_2", "HS ELEC 2", "HSS Elective-2", 4),
    ],
    "Semester 7": [
      cr("ec_se_3", "SE ELEC 3", "Stream Elective-3", 0),
      cr("oe_elec_3", "OE 3", "Open Elective-3", 1),
      cr("sc_elec_1", "SC ELEC 1", "Science Elective-1", 2),
      cr("ec9401", "EC9.401", "B.Tech Project (BTP)-2", 3),
      cr("ethics_1", "ETHICS 1", "Ethics-1", 4),
    ],
    "Semester 8": [
      cr("oe_elec_4", "OE 4", "Open Elective-4", 0),
      cr("oe_elec_5", "OE 5", "Open Elective-5", 1),
      cr("sc_elec_2", "SC ELEC 2", "Science Elective-2", 2),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 3),
      cr("hs_elec_3", "HS ELEC 3", "HSS Elective-3", 4),
    ],
  },

  /* ── ECD  Electronics & Communication (Dual Degree) ────────────── */
  ECD: {
    "Semester 1": [
      cr("ec5101", "EC5.101", "Networks, Signals and Systems", 0),
      cr("ma4101", "MA4.101", "Real Analysis", 1),
      cr("ec2101", "EC2.101", "Digital Systems and Microcontrollers", 2),
      cr("cs0101", "CS0.101", "Computer Programming", 3),
      cr("ec2102", "EC2.102", "Electronic Workshop-1", 4),
    ],
    "Semester 2": [
      cr("cs1201", "CS1.201", "Data Structures and Algorithms", 0),
      cr("ma2101", "MA2.101", "Linear Algebra", 1),
      cr("ec2103", "EC2.103", "Analog Electronic Circuits", 2),
      cr("ec5102", "EC5.102", "Information and Communication", 3),
    ],
    "Semester 3": [
      cr("ma6102", "MA6.102", "Probability and Random Processes", 0),
      cr("ec5201", "EC5.201", "Signal Processing", 1),
      cr("ec5202", "EC5.202", "Systems Thinking", 2),
      cr("ec6201", "EC6.201", "VLSI Design", 3),
      cr("sc1110", "SC1.110", "Science-1", 4),
    ],
    "Semester 4": [
      cr("ec5203", "EC5.203", "Communication Theory", 0),
      cr("ec2202", "EC2.202", "Electronic Workshop-2", 1),
      cr("hs8102", "HS8.102", "Introduction to Human Sciences", 2),
      cr("ec6202", "EC6.202", "Intro to Processor Architecture", 3),
    ],
    "Semester 5": [
      cr("ec_sf_2", "SF ELEC 2", "Stream Foundation-2", 0),
      cr("ec_se_1", "SE ELEC 1", "Stream Elective-1", 1),
      cr("ma_elec", "MA ELEC", "Maths Elective", 2),
      cr("oe_elec_1", "OE 1", "Open Elective-1", 3),
      cr("hs_elec_1", "HS ELEC 1", "HSS Elective-1", 4),
      cr("ec9302", "EC9.302", "Honours-1", 5),
    ],
    "Semester 6": [
      cr("oe_elec_2", "OE 2", "Open Elective-2", 0),
      cr("sc1111", "SC1.111", "Science-2", 1),
      cr("ec_se_2", "SE ELEC 2", "Stream Elective-2", 2),
      cr("hs_elec_2", "HS ELEC 2", "HSS Elective-2", 3),
      cr("ec_se_3", "SE ELEC 3", "Stream Elective-3", 4),
      cr("ec9303", "EC9.303", "Honours-2", 5),
    ],
    "Semester 7": [
      cr("ec_se_4", "SE ELEC 4", "Stream Elective-4", 0),
      cr("oe_elec_3", "OE 3", "Open Elective-3", 1),
      cr("sc_elec_1", "SC ELEC 1", "Science Elective-1", 2),
      cr("ec9402", "EC9.402", "Honours-3", 3),
      cr("ethics_1", "ETHICS 1", "Ethics-1", 4),
      cr("ec_se_5", "SE ELEC 5", "Stream Elective-5", 5),
    ],
    "Semester 8": [
      cr("oe_elec_4", "OE 4", "Open Elective-4", 0),
      cr("oe_elec_5", "OE 5", "Open Elective-5", 1),
      cr("sc_elec_2", "SC ELEC 2", "Science Elective-2", 2),
      cr("ec_se_6", "SE ELEC 6", "Stream Elective-6", 3),
      cr("hs_elec_3", "HS ELEC 3", "HSS Elective-3", 4),
      cr("ethics_2", "ETHICS 2", "Ethics-2", 5),
      cr("ec9403", "EC9.403", "Honours-4", 6),
    ],
    "Semester 9": [
      cr("ec9605", "EC9.605", "Thesis", 0),
    ],
    "Semester 10": [
      cr("ec9605", "EC9.605", "Thesis", 0),
    ],
  },

  /* ── M.Tech CSE  Postgraduate ──────────────────────────────────── */
  "M.Tech CSE": {
    "Semester 1": [
      cr("mt_dsaps", "DSAPS", "Data Structures & Algorithms for Problem Solving", 0),
      cr("mt_mcs_1", "MCS 1", "Maths for Computer Science 1 - Probability & Statistics", 1),
      cr("mt_mcs_2", "MCS 2", "Maths for Computer Science 2 - Linear Algebra", 2),
      cr("mt_ssd", "SSD", "Software Systems Development", 3),
      cr("mt_aos", "AOS", "Advanced Operating Systems", 4),
    ],
    "Semester 2": [
      cr("mt_bouq_1", "BOUQUET 1", "Bouquet Core 1", 0),
      cr("mt_bouq_2", "BOUQUET 2", "Bouquet Core 2", 1),
      cr("mt_area_1", "AREA ELEC 1", "Area Elective 1", 2),
      cr("mt_breadth", "BREADTH / PROJ", "Breadth Elective / Project / Independent Study", 3),
    ],
    "Semester 3": [
      cr("mt_bouq_3", "BOUQUET 3", "Bouquet Core 3", 0),
      cr("mt_bouq_4", "BOUQUET 4", "Bouquet Core 4", 1),
      cr("mt_area_2", "AREA ELEC 2", "Area Elective 2", 2),
      cr("mt_oe_1", "OE / PROJ 1", "Open Elective / Project / Independent Study 1", 3),
    ],
    "Semester 4": [
      cr("mt_area_3", "AREA ELEC 3", "Area Elective 3", 0),
      cr("mt_area_4", "AREA ELEC 4", "Area Elective 4", 1),
      cr("mt_area_5", "AREA ELEC 5", "Area Elective 5", 2),
      cr("mt_oe_2", "OE / PROJ 2", "Open Elective / Project / Independent Study 2", 3),
    ],
  },

  /* ── MS by Research  Postgraduate ──────────────────────────────── */
  "MS by Research": {
    "Semester 1": [],
    "Semester 2": [],
    "Semester 3": [],
    "Semester 4": [],
  },

  /* ── PhD  Postgraduate ─────────────────────────────────────────── */
  PhD: {
    "Semester 1": [],
    "Semester 2": [],
    "Semester 3": [],
    "Semester 4": [],
  },
};

export const BRANCH_INFO: Record<string, BranchInfo> = {
  CGD: { key: "CGD", label: "CGD · CS & Geospatial Technology (Dual Degree)", group: "ug" },
  CHD: { key: "CHD", label: "CHD · CS & Human Sciences (Dual Degree)", group: "ug" },
  CLD: { key: "CLD", label: "CLD · CS & Computational Linguistics (Dual Degree)", group: "ug" },
  CND: { key: "CND", label: "CND · CS & Natural Sciences (Dual Degree)", group: "ug" },
  CSD: { key: "CSD", label: "CSD · Computer Science (Dual Degree)", group: "ug" },
  CSE: { key: "CSE", label: "CSE · Computer Science & Engineering", group: "ug" },
  ECE: { key: "ECE", label: "ECE · Electronics & Communication Engineering", group: "ug" },
  ECD: { key: "ECD", label: "ECD · Electronics & Communication (Dual Degree)", group: "ug" },
  "M.Tech CSE": {
    key: "M.Tech CSE",
    label: "M.Tech CSE · Computer Science & Engineering",
    group: "pg",
    note: "Semester 1 courses are fixed. Semesters 2–4 list the official slots — rename each to the course you take.",
  },
  "MS by Research": {
    key: "MS by Research",
    label: "MS by Research",
    group: "pg",
    note: "No prescribed coursework (at least 24 course credits and 24 thesis credits). Create the semester and add your courses.",
  },
  PhD: {
    key: "PhD",
    label: "PhD",
    group: "pg",
    note: "Coursework is 3 breadth + 3 depth courses chosen with your advisor. Create the semester and add your courses.",
  },
};

export const BRANCHES = Object.keys(SEM_DATA);

export function getBranchInfo(branch: string): BranchInfo | undefined {
  return Object.hasOwn(BRANCH_INFO, branch) ? BRANCH_INFO[branch] : undefined;
}

export function getSemesters(branch: string): string[] {
  return Object.hasOwn(SEM_DATA, branch) ? Object.keys(SEM_DATA[branch]) : [];
}

export function hasCatalogSemester(branch: string, sem: string): boolean {
  return Object.hasOwn(SEM_DATA, branch) && Object.hasOwn(SEM_DATA[branch], sem);
}

export function getCourses(branch: string, sem: string): Course[] {
  return hasCatalogSemester(branch, sem) ? SEM_DATA[branch][sem] : [];
}

function allCatalogCourses(): Course[] {
  return Object.values(SEM_DATA).flatMap((branch) => Object.values(branch).flat());
}

/** First catalog entry with this id (any branch / semester) */
export function findCatalogCourse(id: string): Course | undefined {
  return allCatalogCourses().find((course) => course.id === id);
}

/** Catalog id for a seeded course name such as "CS6.201" */
export function catalogIdForName(name: string): string | undefined {
  return allCatalogCourses().find((course) => course.name === name)?.id;
}

/** Component template for a catalog id; DEFAULT_COURSES first, then SEM_DATA */
export function findTemplate(templateId: string): Course | undefined {
  return DEFAULT_COURSES.find((course) => course.id === templateId) ?? findCatalogCourse(templateId);
}
