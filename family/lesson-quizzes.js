/* Explicit answer contracts audited against the existing 52 lesson evaluators.
 * Capture only the complete, fixed-choice quiz; never child-written free text. */
(function (root) {
  'use strict';
  const SPECS = {
  "sleep-lesson.js": {
    "lessonId": "HB-01",
    "answers": {
      "q1": "b",
      "q2": "a"
    }
  },
  "bones-posture-lesson.js": {
    "lessonId": "HB-02",
    "answers": {
      "q1": "a",
      "q2": "b",
      "q3": "a"
    }
  },
  "muscles-movement-lesson.js": {
    "lessonId": "HB-03",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "breathing-air-lesson.js": {
    "lessonId": "HB-04",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "circulation-heart-lesson.js": {
    "lessonId": "HB-05",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "digestion-nutrients-lesson.js": {
    "lessonId": "HB-06",
    "answers": {
      "q1": "small",
      "q2": "move",
      "q3": "responsible"
    }
  },
  "kidneys-water-balance-lesson.js": {
    "lessonId": "HB-07",
    "answers": {
      "q1": "balance",
      "q2": "route",
      "q3": "responsible"
    }
  },
  "nervous-system-lesson.js": {
    "lessonId": "HB-08",
    "answers": {
      "q1": "path",
      "q2": "vision",
      "q3": "responsible"
    }
  },
  "immunity-vaccines-lesson.js": {
    "lessonId": "HB-09",
    "answers": {
      "q1": "skin",
      "q2": "train",
      "q3": "records"
    }
  },
  "hormones-growth-lesson.js": {
    "lessonId": "HB-10",
    "answers": {
      "q1": "messenger",
      "q2": "predict",
      "q3": "private"
    }
  },
  "body-privacy-consent-lesson.js": {
    "lessonId": "HB-11",
    "answers": {
      "q1": "clear",
      "q2": "stop",
      "q3": "persist"
    }
  },
  "human-body-health-capstone-lesson.js": {
    "lessonId": "HB-12",
    "answers": {
      "q1": "together",
      "q2": "no",
      "q3": "fictional"
    }
  },
  "ai-claims-lesson.js": {
    "lessonId": "AI-01",
    "answers": {
      "q1": "b",
      "q2": "b",
      "q3": "b"
    }
  },
  "privacy-consent-lesson.js": {
    "lessonId": "AI-02",
    "answers": {
      "q1": "b",
      "q2": "a",
      "q3": "b"
    }
  },
  "data-bias-lesson.js": {
    "lessonId": "AI-03",
    "answers": {
      "q1": "a",
      "q2": "b",
      "q3": "c"
    }
  },
  "patterns-features-lesson.js": {
    "lessonId": "AI-04",
    "answers": {
      "q1": "a",
      "q2": "b",
      "q3": "c"
    }
  },
  "ai-confidence-lesson.js": {
    "lessonId": "AI-05",
    "answers": {
      "q1": "b",
      "q2": "b",
      "q3": "b"
    }
  },
  "recommendation-fair-choice-lesson.js": {
    "lessonId": "AI-06",
    "answers": {
      "q1": "b",
      "q2": "a",
      "q3": "b"
    }
  },
  "robots-fail-safe-lesson.js": {
    "lessonId": "AI-07",
    "answers": {
      "q1": "a",
      "q2": "b",
      "q3": "a"
    }
  },
  "generative-ai-provenance-lesson.js": {
    "lessonId": "AI-08",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "image-recognition-privacy-lesson.js": {
    "lessonId": "AI-09",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "responsible-ai-capstone-lesson.js": {
    "lessonId": "AI-10",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "pm25-lesson.js": {
    "lessonId": "ENV-01",
    "answers": {
      "q1": "b",
      "q2": "a",
      "q3": "a"
    }
  },
  "water-cycle-lesson.js": {
    "lessonId": "ENV-02",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "soil-erosion-lesson.js": {
    "lessonId": "ENV-03",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "waste-5r-lesson.js": {
    "lessonId": "ENV-04",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "household-energy-lesson.js": {
    "lessonId": "ENV-05",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "climate-weather-lesson.js": {
    "lessonId": "ENV-06",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "ecosystems-biodiversity-lesson.js": {
    "lessonId": "ENV-07",
    "answers": {
      "q1": "correct",
      "q2": "correct",
      "q3": "correct"
    }
  },
  "flood-drought-resilience-lesson.js": {
    "lessonId": "ENV-08",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "noise-light-pollution-lesson.js": {
    "lessonId": "ENV-09",
    "answers": {
      "q1": "b",
      "q2": "a",
      "q3": "a"
    }
  },
  "chiang-rai-environmental-capstone-lesson.js": {
    "lessonId": "ENV-10",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "levers-lesson.js": {
    "lessonId": "MAKER-01",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "pulleys-gears-lesson.js": {
    "lessonId": "MAKER-02",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "wheels-axles-assessment.js": {
    "lessonId": "MAKER-03",
    "answers": {
      "q1": "together",
      "q2": "friction",
      "q3": "evidence"
    }
  },
  "structures-strength-lesson.js": {
    "lessonId": "MAKER-04",
    "answers": {
      "q1": "route",
      "q2": "triangle",
      "q3": "fair"
    }
  },
  "materials-properties-lesson.js": {
    "lessonId": "MAKER-05",
    "answers": {
      "q1": "tradeoff",
      "q2": "control",
      "q3": "cycle"
    }
  },
  "friction-surfaces-lesson.js": {
    "lessonId": "MAKER-06",
    "answers": {
      "q1": "oppose",
      "q2": "cause",
      "q3": "fit"
    }
  },
  "magnets-sorting-lesson.js": {
    "lessonId": "MAKER-07",
    "answers": {
      "q1": "some",
      "q2": "fair",
      "q3": "review"
    }
  },
  "simple-circuits-lesson.js": {
    "lessonId": "MAKER-08",
    "answers": {
      "q1": "complete",
      "q2": "transform",
      "q3": "stop"
    }
  },
  "heat-insulation-lesson.js": {
    "lessonId": "MAKER-09",
    "answers": {
      "q1": "slow",
      "q2": "contact",
      "q3": "room"
    }
  },
  "community-engineering-capstone-lesson.js": {
    "lessonId": "MAKER-10",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "citizenship-lesson.js": {
    "lessonId": "CIT-01",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "community-decisions-lesson.js": {
    "lessonId": "CIT-02",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "media-evidence-lesson.js": {
    "lessonId": "CIT-03",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "peaceful-dialogue-lesson.js": {
    "lessonId": "CIT-04",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  },
  "community-participation-lesson.js": {
    "lessonId": "CIT-05",
    "answers": {
      "q1": "route",
      "q2": "relevant",
      "q3": "supported"
    }
  },
  "public-rules-fairness-lesson.js": {
    "lessonId": "CIT-06",
    "answers": {
      "q1": "barriers",
      "q2": "checkable",
      "q3": "correct"
    }
  },
  "community-budget-lesson.js": {
    "lessonId": "CIT-07",
    "answers": {
      "q1": "publish",
      "q2": "purpose",
      "q3": "impact"
    }
  },
  "community-data-survey-lesson.js": {
    "lessonId": "CIT-08",
    "answers": {
      "k1": "aggregate",
      "k2": "scope",
      "k3": "limited"
    }
  },
  "emergency-rumours-lesson.js": {
    "lessonId": "CIT-09",
    "answers": {
      "q1": "verify",
      "q2": "known",
      "q3": "safe"
    }
  },
  "community-citizenship-capstone-lesson.js": {
    "lessonId": "CIT-10",
    "answers": {
      "q1": "a",
      "q2": "a",
      "q3": "a"
    }
  }
};
  root.ArshavinLessonQuizSpecs = Object.freeze(SPECS);
  document.addEventListener('submit', function (event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !root.ArshavinLearning?.active()) return;
    const scripts = [...document.scripts].map(node => new URL(node.src || '.',location.href).pathname.split('/').pop());
    const config = scripts.map(name => SPECS[name]).find(Boolean);
    if (!config || !Object.keys(config.answers).every(name => [...form.elements].some(field => field.name === name))) return;
    root.ArshavinLearning.quiz(form, config.answers, {lessonId:config.lessonId});
  });
})(window);
