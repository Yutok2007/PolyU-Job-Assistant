# Synthetic CV test set for v1.1.0

All people, organisations, contact details and experience records in this folder are fictional. They are created only for local parser and matching tests.

Import the files from the Student Profile page. Academic fields should be normalised to the current interface language, while the major and academic-unit selectors should display their verified PolyU abbreviation or JUPAS code.

| File | Source language | Expected faculty | Expected academic unit | Expected major | Expected code shown | Main test |
| --- | --- | --- | --- | --- | --- | --- |
| `01_en_eee_electrical_engineering.md` | English | Faculty of Engineering | Department of Electrical and Electronic Engineering | Electrical Engineering | JS3170 / JS3005 | Standard English engineering CV |
| `02_zh_cn_dsai_data_science.md` | Simplified Chinese | Faculty of Computer and Mathematical Sciences | Department of Data Science and Artificial Intelligence | Data Science and Analytics | JS3223 / JS3006 | Chinese headings and data/AI skills |
| `03_zh_tw_lms_supply_chain.md` | Traditional Chinese | Faculty of Business | Department of Logistics and Maritime Studies | Supply Chain Management and Analytics | JS3070 / JS3003 | Business and logistics vocabulary |
| `04_mixed_cee_environmental_engineering.md` | Mixed Chinese/English | Faculty of Construction and Environment | Department of Civil and Environmental Engineering | Environmental Engineering and Sustainable Development | JS3375 / JS3004 | Mixed-language academic fields |
| `05_en_rs_occupational_therapy.md` | English | Faculty of Health and Social Sciences | Department of Rehabilitation Sciences | Occupational Therapy | JS3624 | Healthcare terminology and placement |
| `06_zh_tw_sd_interaction_design.md` | Traditional Chinese | School of Design | School of Design | Interaction Design | JS3569 | Independent-school auto-fill and design portfolio |
| `07_zh_cn_chem_chemical_technology.md` | Simplified Chinese | Faculty of Science | Department of Chemistry | Chemical Technology | JS3011 / JS3008 | Science background and laboratory skills |

## Important checks

1. Name, email, telephone number and personal summary must not be retained in the saved matching profile.
2. Degree text such as `Bachelor of Engineering (Honours)` should become the page-language equivalent of `Bachelor's degree`, not the entire CV body.
3. The stored academic values should remain clean names. `EEE`, `JS3170` and other identifiers are display metadata only.
4. Internship and project experience should remain separated.
5. Graduation year should be derived from year of study and the current year; it should not be copied blindly from unrelated dates.
