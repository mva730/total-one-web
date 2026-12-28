import styles from './crown.module.css';

const MAX_CROWNS = 3;

/** Короны у команды-фаворита. Больше разница лиг — больше корон, на экране не больше трёх. */
export const Crown = ({
	label,
	count = 1,
}: {
	label?: string;
	count?: number;
}) => {
	const n = Math.max(1, Math.min(Math.round(count) || 1, MAX_CROWNS));

	return (
		<span
			className={styles.crowns}
			role="img"
			aria-label={label}
		>
			{Array.from({ length: n }, (_, index) => (
				<svg
					key={index}
					className={styles.crown}
					viewBox="0 0 16 16"
					width="16"
					height="16"
					aria-hidden="true"
				>
					<path
						d="M2 12h12L12.8 5l-3 2.4L8 4 6.2 7.4l-3-2.4L2 12Z"
						fill="currentColor"
					/>
				</svg>
			))}
		</span>
	);
};
