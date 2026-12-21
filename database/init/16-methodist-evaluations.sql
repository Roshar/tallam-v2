-- Независимые оценки методиста. Не смешиваются со школьными картами
-- card_from_project_teacher_mark3: школьная аналитика остаётся без изменений.
CREATE TABLE IF NOT EXISTS `methodist_evaluations` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `methodist_id` bigint(20) UNSIGNED NOT NULL,
  `teacher_id` varchar(150) NOT NULL,
  `school_id` int(11) NOT NULL,
  `discipline_id` int(11) NOT NULL,
  `card_type` tinyint(4) NOT NULL,
  `thema` varchar(500) NOT NULL,
  `class_id` int(11) NOT NULL,
  `liter_class` varchar(20) NOT NULL DEFAULT '',
  `evaluation_date` date NOT NULL,
  `scores_json` longtext NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_meth_eval_methodist` (`methodist_id`, `evaluation_date`),
  KEY `idx_meth_eval_school` (`school_id`, `evaluation_date`),
  KEY `idx_meth_eval_teacher` (`teacher_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
