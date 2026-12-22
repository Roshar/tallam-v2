import { FormEvent, Fragment, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import "../styles/methodist.css";
import { useAuth } from "../context/AuthContext";
import { CabinetLayout } from "../components/Layout";
import { SearchablePick, type SearchablePickOption } from "../components/SearchablePick";
import {
  FULL_GROUPS,
  METHOD_GROUPS,
  flattenCriteriaGroups,
  type CriterionDef,
} from "../data/evaluationCriteria";
import type {
  EvaluationCardType,
  MethodistTeachersResponse,
} from "../types/school";

const CLASS_OPTIONS = Array.from({ length: 11 }, (_, index) => index + 1);
const LITER_OPTIONS = ["", "А", "Б", "В", "Г", "Д"];
const DATE_MIN = "2000-01-01";
const DATE_MAX = "2100-12-31";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function todayIso(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function emptyScores(criteria: CriterionDef[]): Record<string, string> {
  return Object.fromEntries(criteria.map((item) => [item.key, ""]));
}

export function MethodistEvaluatePage() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [options, setOptions] = useState<MethodistTeachersResponse | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [hintItem, setHintItem] = useState<CriterionDef | null>(null);

  const [schoolId, setSchoolId] = useState("");
  const [schoolQuery, setSchoolQuery] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [teacherQuery, setTeacherQuery] = useState("");
  const [disciplineId, setDisciplineId] = useState("");
  const [cardType, setCardType] = useState<EvaluationCardType>("method");
  const [classId, setClassId] = useState("");
  const [literClass, setLiterClass] = useState("");
  const [dateCreate, setDateCreate] = useState(todayIso());
  const [thema, setThema] = useState("");
  const [scores, setScores] = useState<Record<string, string>>({});

  const groups = cardType === "full" ? FULL_GROUPS : METHOD_GROUPS;
  const criteria = useMemo(() => flattenCriteriaGroups(groups), [groups]);
  const selectedTeacher = options?.teachers.find((item) => item.id === teacherId);
  const schoolCounts = new Map<number, { name: string; count: number }>();
  for (const teacher of options?.teachers ?? []) {
    const current = schoolCounts.get(teacher.schoolId);
    if (current) current.count += 1;
    else schoolCounts.set(teacher.schoolId, { name: teacher.schoolName, count: 1 });
  }
  const schoolOptionList: SearchablePickOption[] = Array.from(schoolCounts.entries())
    .map(([id, value]) => ({
      id: String(id),
      label: value.name,
      hint: `Педагогов по вашему предмету: ${value.count}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "ru"));
  const teacherOptionList: SearchablePickOption[] = (options?.teachers ?? [])
    .filter((teacher) => String(teacher.schoolId) === schoolId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"))
    .map((teacher) => ({
      id: teacher.id,
      label: teacher.fullName,
      hint: teacher.subjects.map((subject) => subject.title).join(", "),
    }));

  useEffect(() => {
    if (user?.accountType !== "methodist") return;
    let active = true;
    api
      .methodistEvaluationOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, [user?.accountType]);

  useEffect(() => {
    setScores(emptyScores(criteria));
  }, [criteria]);

  if (loading) {
    return <div className="loading-state">Загрузка...</div>;
  }
  if (!user || user.accountType !== "methodist") {
    return <Navigate to="/auth" replace />;
  }

  const fullName = [user.surname, user.firstname, user.patronymic]
    .filter(Boolean)
    .join(" ");

  function goCabinet(view: "schools" | "cards" | "my") {
    navigate(
      view === "schools"
        ? "/methodist/cabinet"
        : `/methodist/cabinet?view=${view}`,
    );
  }

  function chooseSchool(option: SearchablePickOption) {
    setSchoolId(option.id);
    setSchoolQuery(option.label);
    setTeacherId("");
    setTeacherQuery("");
    setDisciplineId("");
    setScores(emptyScores(criteria));
    setError("");
  }

  function handleSchoolQuery(value: string) {
    setSchoolQuery(value);
    if (schoolId) {
      setSchoolId("");
      setTeacherId("");
      setTeacherQuery("");
      setDisciplineId("");
      setScores(emptyScores(criteria));
    }
    setError("");
  }

  function clearSchool() {
    setSchoolId("");
    setSchoolQuery("");
    setTeacherId("");
    setTeacherQuery("");
    setDisciplineId("");
    setScores(emptyScores(criteria));
    setError("");
  }

  function chooseTeacher(option: SearchablePickOption) {
    const teacher = options?.teachers.find((item) => item.id === option.id);
    setTeacherId(option.id);
    setTeacherQuery(option.label);
    setDisciplineId(teacher?.subjects[0] ? String(teacher.subjects[0].id) : "");
    setScores(emptyScores(criteria));
    setError("");
  }

  function handleTeacherQuery(value: string) {
    setTeacherQuery(value);
    if (teacherId) {
      setTeacherId("");
      setDisciplineId("");
      setScores(emptyScores(criteria));
    }
    setError("");
  }

  function clearTeacher() {
    setTeacherId("");
    setTeacherQuery("");
    setDisciplineId("");
    setScores(emptyScores(criteria));
    setError("");
  }

  function handleTypeChange(value: string) {
    setCardType(value === "full" ? "full" : "method");
    setScores({});
    setError("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!schoolId) {
      setError("Выберите школу");
      return;
    }
    if (!teacherId) {
      setError("Выберите педагога");
      return;
    }
    if (!disciplineId) {
      setError("Выберите предмет");
      return;
    }
    if (!DATE_RE.test(dateCreate) || dateCreate < DATE_MIN || dateCreate > DATE_MAX) {
      setError("Укажите корректную дату урока");
      return;
    }
    if (!thema.trim()) {
      setError("Укажите тему урока");
      return;
    }
    const missing = criteria.find((item) => scores[item.key] === undefined || scores[item.key] === "");
    if (missing) {
      setError(`Укажите оценку: ${missing.code}. ${missing.title}`);
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.createMethodistEvaluation({
        teacherId,
        disciplineId: Number(disciplineId),
        cardType,
        classId: Number(classId),
        literClass,
        dateCreate,
        thema: thema.trim(),
        scores: Object.fromEntries(
          criteria.map((item) => [item.key, Number(scores[item.key])]),
        ),
      });
      navigate(`/methodist/my-cards/${result.id}?view=my`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CabinetLayout
      roleLabel="Методист"
      userName={fullName || user.email}
      userEmail={user.email}
      onLogout={() => void logout()}
      menu={[
        {
          id: "schools",
          label: "Школы",
          onClick: () => goCabinet("schools"),
        },
        {
          id: "cards",
          label: "Карты оценивания",
          onClick: () => goCabinet("cards"),
        },
        {
          id: "my",
          label: "Мои оценки",
          active: true,
          onClick: () => goCabinet("my"),
        },
      ]}
    >
      <div className="evaluate-page evaluation-view mp-evaluate-page">
        <div className="mp-card-nav print-hide">
          <Link to="/methodist/cabinet?view=my" className="teacher-profile__back">
            ← К моим оценкам
          </Link>
        </div>

        {error ? <div className="alert alert-error">{error}</div> : null}
        {loadingOptions ? <p className="mp-loading">Загрузка...</p> : null}

        {!loadingOptions && options ? (
          <form className="evaluate-form" onSubmit={handleSubmit}>
            <section className="evaluate-meta">
              <h2 className="evaluate-meta__title">Оценить урок</h2>
              <p className="mp-evaluate-note">
                Оценка методиста сохраняется отдельно от школьной и не заменяет её.
              </p>
              {selectedTeacher ? (
                <h3 className="evaluate-meta__fio">
                  ФИО: {selectedTeacher.fullName}
                </h3>
              ) : null}

              <div className="evaluate-meta__fields">
                <div className="form-group">
                  <SearchablePick
                    id="methodist-school-pick"
                    label="Шаг 1. Школа"
                    value={schoolId}
                    query={schoolQuery}
                    options={schoolOptionList}
                    onQueryChange={handleSchoolQuery}
                    onSelect={chooseSchool}
                    onClear={clearSchool}
                    placeholder="Название школы, например СОШ 3"
                    emptyText="Школа не найдена"
                  />
                </div>

                <div className="form-group">
                  <SearchablePick
                    id="methodist-teacher-pick"
                    label="Шаг 2. Педагог"
                    value={teacherId}
                    query={teacherQuery}
                    options={teacherOptionList}
                    onQueryChange={handleTeacherQuery}
                    onSelect={chooseTeacher}
                    onClear={clearTeacher}
                    placeholder="Начните вводить ФИО педагога"
                    emptyText="Педагог не найден"
                    disabled={!schoolId}
                  />
                </div>

                <div className="evaluate-meta__row">
                  <div className="form-group">
                    <label htmlFor="methodist-discipline">Предмет</label>
                    <select
                      id="methodist-discipline"
                      className="form-input"
                      value={disciplineId}
                      onChange={(event) => setDisciplineId(event.target.value)}
                      required
                    >
                      <option value="">Выберите предмет</option>
                      {(selectedTeacher?.subjects ?? []).map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="methodist-card-type">Тип карты</label>
                    <select
                      id="methodist-card-type"
                      className="form-input"
                      value={cardType}
                      onChange={(event) => handleTypeChange(event.target.value)}
                    >
                      <option value="method">Методические компетенции (33 балла)</option>
                      <option value="full">Комплексная (58 баллов)</option>
                    </select>
                  </div>
                </div>

                <div className="evaluate-meta__row">
                  <div className="form-group">
                    <label htmlFor="methodist-class">Класс</label>
                    <select
                      id="methodist-class"
                      className="form-input"
                      value={classId}
                      onChange={(event) => setClassId(event.target.value)}
                      required
                    >
                      <option value="">Выберите класс</option>
                      {CLASS_OPTIONS.map((value) => (
                        <option key={value} value={value}>
                          {value} класс
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="methodist-liter">Литера</label>
                    <select
                      id="methodist-liter"
                      className="form-input"
                      value={literClass}
                      onChange={(event) => setLiterClass(event.target.value)}
                    >
                      <option value="">Выбрать литер (при наличии)</option>
                      {LITER_OPTIONS.filter(Boolean).map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="evaluate-meta__row">
                  <div className="form-group">
                    <label htmlFor="methodist-date">Дата урока</label>
                    <input
                      id="methodist-date"
                      className="form-input"
                      type="date"
                      value={dateCreate}
                      min={DATE_MIN}
                      max={DATE_MAX}
                      onChange={(event) => setDateCreate(event.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="methodist-thema">Тема урока</label>
                    <input
                      id="methodist-thema"
                      className="form-input"
                      value={thema}
                      onChange={(event) => setThema(event.target.value)}
                      maxLength={500}
                      placeholder="Тема урока"
                      required
                    />
                  </div>
                </div>
              </div>
            </section>

            <div className="evaluate-table-wrap">
              <table className="evaluate-table">
                <colgroup>
                  <col className="evaluate-table__col-label" />
                  <col className="evaluate-table__col-score" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="evaluate-table__label">Виды компетенций</th>
                    <th className="evaluate-table__score">Оценка в баллах</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => (
                    <Fragment key={group.id}>
                      <tr className="evaluate-table__group">
                        <td className="evaluate-table__label">{group.title}</td>
                        <td className="evaluate-table__score">
                          {group.maxScoreLabel}
                        </td>
                      </tr>
                      {group.subsections.map((section) => (
                        <Fragment key={`${group.id}-${section.id}`}>
                          {section.title ? (
                            <tr className="evaluate-table__subsection">
                              <td className="evaluate-table__label" colSpan={2}>
                                {section.title}
                              </td>
                            </tr>
                          ) : null}
                          {section.items.map((item) => (
                            <tr key={item.key} className="evaluate-table__item">
                              <td className="evaluate-table__label">
                                <div className="evaluate-table__criterion">
                                  <span>
                                    {item.code}. {item.title}
                                  </span>
                                  <button
                                    type="button"
                                    className="evaluate-hint-btn"
                                    aria-label={`Подсказка по критерию ${item.code}`}
                                    title="Критерии оценивания"
                                    onClick={() => setHintItem(item)}
                                  >
                                    ?
                                  </button>
                                </div>
                              </td>
                              <td className="evaluate-table__score">
                                <select
                                  className="form-input evaluate-table__select"
                                  value={scores[item.key] ?? ""}
                                  onChange={(event) =>
                                    setScores((previous) => ({
                                      ...previous,
                                      [item.key]: event.target.value,
                                    }))
                                  }
                                  required
                                  aria-label={`Оценка ${item.code}`}
                                >
                                  <option value="">Выбрать</option>
                                  {item.options.map((option) => (
                                    <option
                                      key={`${item.key}-${option.value}-${option.label}`}
                                      value={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="evaluate-form__actions">
              <Link to="/methodist/cabinet?view=my" className="btn btn-ghost">
                Отмена
              </Link>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Сохранение..." : "Сохранить оценку"}
              </button>
            </div>
          </form>
        ) : null}

        {hintItem ? (
          <div
            className="evaluate-hint-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="methodist-hint-title"
            onClick={() => setHintItem(null)}
          >
            <div className="evaluate-hint-modal__dialog" onClick={(e) => e.stopPropagation()}>
              <div className="evaluate-hint-modal__head">
                <h4 id="methodist-hint-title">Критерии оценивания действий учителя</h4>
                <button
                  type="button"
                  className="evaluate-hint-modal__close"
                  aria-label="Закрыть"
                  onClick={() => setHintItem(null)}
                >
                  ×
                </button>
              </div>
              <div className="evaluate-hint-modal__body">
                <p className="evaluate-hint-modal__criterion">
                  <strong>
                    {hintItem.code}. {hintItem.title}
                  </strong>
                </p>
                {hintItem.hint ? (
                  <div
                    className="evaluate-hint-modal__content"
                    dangerouslySetInnerHTML={{ __html: hintItem.hint }}
                  />
                ) : (
                  <p className="evaluate-hint-modal__placeholder">
                    Краткие пояснения по баллам для этого пункта появятся здесь.
                  </p>
                )}
              </div>
              <div className="evaluate-hint-modal__footer">
                <button type="button" className="btn btn-primary" onClick={() => setHintItem(null)}>
                  Понятно
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </CabinetLayout>
  );
}
