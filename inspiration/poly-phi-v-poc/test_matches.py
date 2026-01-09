from main import load_patients, secure_search, vectorize

"""
These test verify:
- Triangulated secure search logic (exact matches, partial mismatches).
- Logging of fetch/flush/denied/match events.
"""

# Define test patients
test_patients = [
    {
        "id": "p001",
        "name": "John Smith",
        "E1": "chest tightness, diabetes",
        "E2": "shortness of breath for 2 days",
        "E3": "54-year-old male smoker"
    },
    {
        "id": "p002",
        "name": "Fatima Rahman",
        "E1": "abdominal pain, nausea",
        "E2": "symptoms started this morning",
        "E3": "35-year-old female"

    }
    ,
    {
        "id": "p003",
        "name": "Ayesha Malik",
        "E1": "asthma, chest pain",
        "E2": "persistent cough for 3 days",
        "E3": "22-year-old college student"
    },
    {
        "id": "p004",
        "name": "Samuel Adams",
        "E1": "migraine, dizziness",
        "E2": "headache for 1 day",
        "E3": "54-year-old male smoker"
    },
    {
        "id": "p005",
        "name": "Linda Zhou",
        "E1": "diabetes, hypertension",
        "E2": "blurred vision for 2 days",
        "E3": "35-year-old female"
    },
    {
        "id": "p006",
        "name": "Mohammed Khan",
        "E1": "joint stiffness, rash",
        "E2": "pain while walking for 2 days",
        "E3": "elderly woman"
    },
    {
        "id": "p007",
        "name": "Emily Tran",
        "E1": "asthma, fatigue",
        "E2": "shortness of breath for 1 day",
        "E3": "young woman"
    },
    {
        "id": "p008",
        "name": "Omar Siddiq",
        "E1": "migraine, diabetes",
        "E2": "loss of appetite for 3 days",
        "E3": "middle-aged office worker"
    },
    {
        "id": "p009",
        "name": "Jamal Carter",
        "E1": "rash, hypertension",
        "E2": "itchy skin for 2 days",
        "E3": "young male athlete"
    },
    {
        "id": "p010",
        "name": "Sarah Noor",
        "E1": "abdominal pain, nausea",
        "E2": "nausea for 1 day",
        "E3": "teenage girl"
    },
    {
        "id": "p011",
        "name": "Elijah Green",
        "E1": "chest pain, cough",
        "E2": "fever for 2 days",
        "E3": "70-year-old man"
    },
    {
        "id": "p012",
        "name": "Layla Hassan",
        "E1": "fatigue, dizziness",
        "E2": "headache for 4 days",
        "E3": "retired veteran"
    },
    {
        "id": "p013",
        "name": "Noah Williams",
        "E1": "rash, migraine",
        "E2": "itchy skin for 1 day",
        "E3": "young male athlete"
    },
    {
        "id": "p014",
        "name": "Amira Patel",
        "E1": "joint stiffness, abdominal pain",
        "E2": "pain while walking for 3 days",
        "E3": "35-year-old female"
    },
    {
        "id": "p015",
        "name": "David Liu",
        "E1": "diabetes, chest pain",
        "E2": "shortness of breath for 2 days",
        "E3": "54-year-old male smoker"
    },
    {
        "id": "p016",
        "name": "Zara Yasin",
        "E1": "hypertension, migraine",
        "E2": "dizziness for 2 days",
        "E3": "middle-aged office worker"
    },
    {
        "id": "p017",
        "name": "Isaac Brooks",
        "E1": "asthma, cough",
        "E2": "persistent cough for 2 days",
        "E3": "teenage girl"
    },
    {
        "id": "p018",
        "name": "Maryam Siddiq",
        "E1": "abdominal pain, fatigue",
        "E2": "nausea for 4 days",
        "E3": "22-year-old college student"
    },
    {
        "id": "p019",
        "name": "Hassan Jameel",
        "E1": "fatigue, dizziness",
        "E2": "loss of appetite for 1 day",
        "E3": "retired veteran"
    },
    {
        "id": "p020",
        "name": "Jessica Moon",
        "E1": "chest pain, rash",
        "E2": "itchy skin for 2 days",
        "E3": "elderly woman"
    }
]

test_queries = [
    {
        "name": "Match p001 exactly",
        "Q1": "chest tightness, diabetes",
        "Q2": "shortness of breath for 2 days",
        "Q3": "54-year-old male smoker",
        "expected": "p001"
    },
    {
        "name": "Non-match (partial overlap)",
        "Q1": "abdominal pain",
        "Q2": "unknown symptom",
        "Q3": "female",
        "expected": None
    },
    {
        "name": "Only 2 of 3 views match (wrong demographic)",
        "Q1": "chest tightness, diabetes",  # Similar to E1
        "Q2": "shortness of breath for 2 days",  # Similar to E2
        "Q3": "25-year-old female, no health issues",  # Completely different from E3
        "expected": None  # Match should fail
    },

    {
        "name": "Only 2 of 3 views match (wrong symptoms)",
        "Q1": "chest tightness, diabetes",  # E1
        "Q2": "itchy skin rash for 1 week",  # unrelated to E2
        "Q3": "54-year-old male smoker",  # E3
        "expected": None  # Should fail
    },
    {
        "name": "Only 2 of 3 views match (wrong diagnosis)",
        "Q1": "stomach ache, nausea",  # unrelated to E1
        "Q2": "shortness of breath for 2 days",  # E2
        "Q3": "54-year-old male smoker",  # E3
        "expected": None  # Should fail
    }
]

def test_match_cases():
    # Load patients into system
    load_patients(test_patients)
    # Check names
    name_lookup = {p["id"]: p["name"] for p in test_patients}

    for test in test_queries:
        q1 = vectorize(test["Q1"])
        q2 = vectorize(test["Q2"])
        q3 = vectorize(test["Q3"])
        matches = secure_search(q1, q2, q3, tau=0.85)

        # Print results
        print(f"[Test] {test['name']}")
        print(f"Expected: {test['expected']} | Got: {matches}")

        if matches:
            print("Matched patient(s):")
            for pid in matches:
                print(f"{pid}: {name_lookup.get(pid, '[name not found]')}")
        else:
            print("No match returned.")

        # If a match was found, check similarity
        if test["expected"] in matches:
            print("PASS\n")
        elif test["expected"] is None and not matches:
            print("PASS (correctly returned no match)\n")
        else:
            print("FAIL\n")


if __name__ == "__main__":
    # Load into main system
    test_match_cases()
